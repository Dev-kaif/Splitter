import { createHash, randomUUID } from 'node:crypto'
import type { ClientSession } from 'mongodb'
import { client, db } from '../db.js'
import { BillModel } from '../models/bill.js'
import type { Bill } from '../types.js'
import { ApiError } from './error-handler.js'

export type ShareTarget = { billId: string; shareId: string }

type PaymentResult = ShareTarget & {
  paidAt: string | null
  changed: boolean
  paymentEventId: string | null
}
type PaymentResponse = { eventId: string; changes: PaymentResult[] }
type PaymentEvent = {
  _id: string
  ownerId: string
  shares: ShareTarget[]
  undone: boolean
  shareEventIds?: string[]
  parentEventId?: string
}

export const paymentEvents = db.collection<PaymentEvent>('paymentEvents')

export const paymentRequests = db.collection<{
  _id: string
  hash: string
  expiresAt: Date
  response: PaymentResponse
}>('paymentRequests')

export async function withPaymentKey(
  ownerId: string,
  key: string,
  operation: string,
  body: unknown,
  apply: (session: ClientSession) => Promise<PaymentResponse>,
) {
  const id = JSON.stringify([ownerId, key])
  const hash = createHash('sha256')
    .update(JSON.stringify([operation, body]))
    .digest('hex')

  function replay(record: { hash: string; response: PaymentResponse }) {
    if (record.hash !== hash)
      throw new ApiError(422, 'Idempotency key was used for another request')
    return record.response
  }

  try {
    return await client.withSession((session) =>
      session.withTransaction(async () => {
        const existing = await paymentRequests.findOne({ _id: id }, { session })
        if (existing) return replay(existing)

        const response = await apply(session)
        await paymentRequests.insertOne(
          {
            _id: id,
            hash,
            response,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
          { session },
        )
        return response
      }),
    )
  } catch (error) {
    // Concurrent requests that touch disjoint shares can race on the unique request ID.
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      const committed = await paymentRequests.findOne({ _id: id })
      if (committed) return replay(committed)
    }
    throw error
  }
}

export async function applyPaymentEvent(
  ownerId: string,
  operation: { shares: ShareTarget[] } | { undoEventId: string },
  session: ClientSession,
): Promise<PaymentResponse> {
  const undo = 'undoEventId' in operation
  const eventId = undo ? operation.undoEventId : randomUUID()
  const event = undo ? await paymentEvents.findOne({ _id: eventId, ownerId }, { session }) : null
  if (undo && !event) throw new ApiError(404, 'Payment event not found')
  const targets = 'shares' in operation ? operation.shares : (event?.shares ?? [])

  if (!undo && targets.length > 1) {
    const paidStates = await Promise.all(
      targets.map(async (target) => {
        const bill = await BillModel.findOne({ _id: target.billId, ownerId }).session(session)
        const share = bill?.shares.find((share) => share.id === target.shareId)
        if (!bill || !share) throw new ApiError(404, 'Share not found')
        return Boolean(share.paidAt)
      }),
    )

    if (paidStates.some(Boolean) && paidStates.some((paid) => !paid)) {
      throw new ApiError(409, 'A payment batch cannot mix paid and pending shares')
    }
  }

  const changes: PaymentResult[] = []
  const changedShares: ShareTarget[] = []
  const now = new Date().toISOString()

  const childEvents: PaymentEvent[] = []
  const shareEventIds: string[] = []

  for (const [index, target] of targets.entries()) {
    const bill = await BillModel.findOne({ _id: target.billId, ownerId }).session(session)
    const share = bill?.shares.find((share) => share.id === target.shareId)
    if (!bill || !share) throw new ApiError(404, 'Share not found')

    const shareEventId = undo ? (event?.shareEventIds?.[index] ?? eventId) : undefined
    const shareEvent =
      undo && shareEventId !== eventId
        ? await paymentEvents.findOne({ _id: shareEventId, ownerId }, { session })
        : event
    const changed = undo
      ? !event?.undone && !shareEvent?.undone && share.paymentEventId === shareEventId
      : !share.paidAt

    if (changed) {
      share.paidAt = undo ? null : now
      share.idempotencyKey = undo ? undefined : randomUUID()
      if (undo) {
        share.paymentEventId = undefined
      } else {
        const newShareEventId = randomUUID()
        share.paymentEventId = newShareEventId
        shareEventIds.push(newShareEventId)
        childEvents.push({
          _id: newShareEventId,
          ownerId,
          shares: [target],
          undone: false,
          parentEventId: eventId,
        })
      }
      await bill.save({ session })
      changedShares.push(target)
    }

    changes.push({
      ...target,
      paidAt: share.paidAt ?? null,
      changed,
      paymentEventId: share.paymentEventId ?? null,
    })
  }

  if (!undo) {
    if (childEvents.length) await paymentEvents.insertMany(childEvents, { session })
    await paymentEvents.insertOne(
      {
        _id: eventId,
        ownerId,
        shares: changedShares,
        shareEventIds,
        undone: false,
      },
      { session },
    )
  } else {
    if (event?.shareEventIds?.length) {
      await paymentEvents.updateMany(
        { _id: { $in: event.shareEventIds }, ownerId },
        { $set: { undone: true } },
        { session },
      )
    }
    if (!event?.undone) {
      await paymentEvents.updateOne(
        { _id: eventId, ownerId },
        { $set: { undone: true } },
        { session },
      )
    }
  }

  return { eventId, changes }
}

export async function splitGroupedPaymentEvents() {
  for await (const candidate of paymentEvents.find({
    shareEventIds: { $exists: false },
    'shares.1': { $exists: true },
  })) {
    if (candidate.shares.length < 2) continue

    await client.withSession((session) =>
      session.withTransaction(async () => {
        const event = await paymentEvents.findOne({ _id: candidate._id }, { session })
        if (!event || event.shareEventIds || event.shares.length < 2) return

        const childEvents: PaymentEvent[] = []
        const shareEventIds: string[] = []

        for (const target of event.shares) {
          const bill = await BillModel.findOne({
            _id: target.billId,
            ownerId: event.ownerId,
          }).session(session)
          const share = bill?.shares.find((share) => share.id === target.shareId)
          if (!bill || !share) {
            throw new ApiError(404, 'Payment event references a missing share')
          }

          const shareEventId = randomUUID()
          const isCurrentPayment = share.paymentEventId === event._id
          if (isCurrentPayment) {
            share.paymentEventId = shareEventId
            await bill.save({ session })
          }

          shareEventIds.push(shareEventId)
          childEvents.push({
            _id: shareEventId,
            ownerId: event.ownerId,
            shares: [target],
            undone: event.undone || !isCurrentPayment,
            parentEventId: event._id,
          })
        }

        await paymentEvents.insertMany(childEvents, { session })
        await paymentEvents.updateOne(
          { _id: event._id, ownerId: event.ownerId },
          { $set: { shareEventIds } },
          { session },
        )
      }),
    )
  }
}

// Older payments have no batch identity, so each recorded share gets its own event.
export async function attachLegacyPaymentEvents() {
  const missingEvent = { paidAt: { $type: 'string' }, paymentEventId: { $exists: false } }
  const bills = db.collection<Bill>('bills')

  for await (const candidate of bills.find(
    { shares: { $elemMatch: missingEvent } },
    { projection: { _id: 1 } },
  )) {
    await client.withSession((session) =>
      session.withTransaction(async () => {
        const bill = await bills.findOne({ _id: candidate._id }, { session })
        if (!bill) return

        const events = []
        for (const share of bill.shares) {
          if (!share.paidAt || share.paymentEventId) continue

          const eventId = randomUUID()
          share.paymentEventId = eventId
          events.push({
            _id: eventId,
            ownerId: bill.ownerId,
            shares: [{ billId: bill._id, shareId: share.id }],
            undone: false,
          })
        }

        if (!events.length) return
        await paymentEvents.insertMany(events, { session })
        await bills.updateOne({ _id: bill._id }, { $set: { shares: bill.shares } }, { session })
      }),
    )
  }
}
