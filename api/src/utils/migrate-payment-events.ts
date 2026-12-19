import { randomUUID } from 'node:crypto'
import { db, inTransaction } from '../db.js'
import { BillModel } from '../models/bill.js'
import type { Bill } from '../types.js'
import { ApiError } from './error-handler.js'
import { type PaymentEvent, paymentEvents } from './payment-events.js'

export async function splitGroupedPaymentEvents() {
  for await (const candidate of paymentEvents.find({
    shareEventIds: { $exists: false },
    'shares.1': { $exists: true },
  })) {
    await inTransaction(async (session) => {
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
        })
      }

      await paymentEvents.insertMany(childEvents, { session })
      await paymentEvents.updateOne(
        { _id: event._id, ownerId: event.ownerId },
        { $set: { shareEventIds } },
        { session },
      )
    })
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
    await inTransaction(async (session) => {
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
    })
  }
}
