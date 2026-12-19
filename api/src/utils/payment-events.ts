import { randomUUID } from 'node:crypto'
import type { ClientSession } from 'mongodb'
import { db } from '../db.js'
import { BillModel } from '../models/bill.js'
import { PaymentKeyModel } from '../models/payment-key.js'
import type { Bill } from '../types.js'
import { ApiError } from './error-handler.js'
import { publicShare } from './responses.js'

type ShareTarget = { billId: string; shareId: string }

type PaymentResult = ShareTarget & {
  paidAt: string | null
  changed: boolean
  paymentEventId: string | null
}
type PaymentResponse = { eventId: string; changes: PaymentResult[] }
export type PaymentEvent = {
  _id: string
  ownerId: string
  shares: ShareTarget[]
  undone: boolean
  shareEventIds?: string[]
}

export const paymentEvents = db.collection<PaymentEvent>('paymentEvents')

async function loadShares(ownerId: string, targets: ShareTarget[], session: ClientSession) {
  const billIds = [...new Set(targets.map(({ billId }) => billId))]
  const bills = await BillModel.find({ _id: { $in: billIds }, ownerId }).session(session)
  const billById = new Map(bills.map((bill) => [bill._id, bill]))

  return targets.map((target) => {
    const bill = billById.get(target.billId)
    const share = bill?.shares.find(({ id }) => id === target.shareId)
    if (!bill || !share) throw new ApiError(404, 'Share not found')
    return { target, bill, share }
  })
}

export async function paySingleShare(
  ownerId: string,
  target: ShareTarget,
  key: string,
  session: ClientSession,
) {
  const records = await loadShares(ownerId, [target], session)
  const record = records[0]
  if (!record) throw new ApiError(404, 'Share not found')
  const { share } = record

  // Prevent a retry from before the upgrade from applying after an undo.
  const legacy = await PaymentKeyModel.findById(key).session(session).lean()
  if (legacy?.billId === target.billId && legacy.shareId === target.shareId) {
    if (share.paidAt && share.idempotencyKey === key) {
      return { ...publicShare(share), billId: target.billId }
    }
    throw new ApiError(409, 'The original payment is no longer available for replay')
  }
  if (legacy && (await BillModel.exists({ _id: legacy.billId, ownerId }).session(session))) {
    throw new ApiError(422, 'Idempotency key was used for another request')
  }

  if (share.amountPaise === 0) throw new ApiError(409, 'This share has no payment due')
  await markSharesPaid(ownerId, records, session, key)
  return { ...publicShare(share), billId: target.billId }
}

export async function payShares(ownerId: string, targets: ShareTarget[], session: ClientSession) {
  const records = await loadShares(ownerId, targets, session)
  return markSharesPaid(ownerId, records, session)
}

async function markSharesPaid(
  ownerId: string,
  records: Awaited<ReturnType<typeof loadShares>>,
  session: ClientSession,
  singleKey?: string,
): Promise<PaymentResponse> {
  const hasPaid = records.some(({ share }) => share.amountPaise > 0 && share.paidAt)
  const hasPending = records.some(({ share }) => share.amountPaise > 0 && !share.paidAt)
  if (hasPaid && singleKey) throw new ApiError(409, 'Share has already been paid')
  if (hasPaid && hasPending) {
    throw new ApiError(409, 'A payment batch cannot mix paid and pending shares')
  }

  const eventId = randomUUID()
  const now = new Date().toISOString()
  const changedBills = new Set<(typeof records)[number]['bill']>()
  const events: PaymentEvent[] = []
  const changes = records.map(({ target, bill, share }) => {
    const changed = share.amountPaise > 0 && !share.paidAt
    if (changed) {
      const shareEventId = singleKey ? eventId : randomUUID()
      share.paidAt = now
      share.idempotencyKey = singleKey ?? shareEventId
      share.paymentEventId = shareEventId
      changedBills.add(bill)
      events.push({
        _id: shareEventId,
        ownerId,
        shares: [target],
        undone: false,
      })
    }
    return paymentResult(target, share, changed)
  })

  for (const bill of changedBills) await bill.save({ session })
  if (!singleKey) {
    events.push({
      _id: eventId,
      ownerId,
      shares: events.flatMap((event) => event.shares),
      shareEventIds: events.map((event) => event._id),
      undone: false,
    })
  }
  if (events.length) await paymentEvents.insertMany(events, { session })
  return { eventId, changes }
}

function paymentResult(target: ShareTarget, share: Bill['shares'][number], changed: boolean) {
  return {
    ...target,
    paidAt: share.paidAt ?? null,
    changed,
    paymentEventId: share.paymentEventId ?? null,
  }
}

export async function undoPayments(
  ownerId: string,
  eventIds: string[],
  session: ClientSession,
): Promise<PaymentResult[]> {
  const events = await paymentEvents
    .find({ _id: { $in: eventIds }, ownerId }, { session })
    .toArray()
  const eventsById = new Map(events.map((event) => [event._id, event]))
  if (events.length !== eventIds.length) throw new ApiError(404, 'Payment event not found')

  const eventIdsToUndo = new Set<string>()
  const coveredShares = new Map<string, { target: ShareTarget; activeEventIds: Set<string> }>()
  for (const eventId of eventIds) {
    const event = eventsById.get(eventId)
    if (!event) throw new ApiError(404, 'Payment event not found')
    if (!event.undone) eventIdsToUndo.add(eventId)

    for (const [index, target] of event.shares.entries()) {
      const key = JSON.stringify([target.billId, target.shareId])
      const entry = coveredShares.get(key) ?? { target, activeEventIds: new Set<string>() }
      if (!event.undone) {
        const shareEventId = event.shareEventIds?.[index] ?? eventId
        entry.activeEventIds.add(shareEventId)
        eventIdsToUndo.add(shareEventId)
      }
      coveredShares.set(key, entry)
    }
  }

  const entries = [...coveredShares.values()]
  const records = await loadShares(
    ownerId,
    entries.map(({ target }) => target),
    session,
  )
  const changedBills = new Set<(typeof records)[number]['bill']>()
  const changes = records.map(({ target, bill, share }, index) => {
    const changed = Boolean(
      share.paidAt &&
      share.paymentEventId &&
      entries[index]?.activeEventIds.has(share.paymentEventId),
    )
    if (changed) {
      share.paidAt = null
      share.idempotencyKey = undefined
      share.paymentEventId = undefined
      changedBills.add(bill)
    }
    return paymentResult(target, share, changed)
  })

  for (const bill of changedBills) await bill.save({ session })
  if (eventIdsToUndo.size) {
    await paymentEvents.updateMany(
      { _id: { $in: [...eventIdsToUndo] }, ownerId, undone: false },
      { $set: { undone: true } },
      { session },
    )
  }
  return changes
}
