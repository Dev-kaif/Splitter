import { Router } from 'express'
import { client } from '../db.js'
import { BillModel } from '../models/bill.js'
import { PaymentKeyModel } from '../models/payment-key.js'
import { ApiError } from '../utils/error-handler.js'
import { publicShare } from '../utils/responses.js'

const router = Router()

router.post('/bills/:billId/shares/:shareId/pay', async (req, res) => {
  const idempotencyKey = req.get('Idempotency-Key')?.trim()
  if (!idempotencyKey || idempotencyKey.length > 128) {
    throw new ApiError(400, 'Idempotency-Key must contain between 1 and 128 characters')
  }

  const payment = await client.withSession((session) =>
    session.withTransaction(async () => {
      const bill = await BillModel.findOne(
        { _id: req.params.billId, ownerId: String(res.locals.userId) },
        null,
        { session },
      )

      const share = bill?.shares.find((share) => share.id === req.params.shareId)
      if (!bill || !share) {
        throw new ApiError(404, 'Share not found')
      }

      if (share.paidAt) {
        if (share.idempotencyKey !== idempotencyKey) {
          throw new ApiError(409, 'Share has already been paid')
        }

        return { ...publicShare(share), billId: bill._id }
      }

      // Reserve the key and mark the share paid in the same transaction.
      // A failed or competing payment rolls back both writes.
      await new PaymentKeyModel({
        _id: idempotencyKey,
        billId: bill._id,
        shareId: share.id,
      }).save({ session })

      share.paidAt = new Date().toISOString()
      share.idempotencyKey = idempotencyKey
      await bill.save({ session })

      return { ...publicShare(share), billId: bill._id }
    }),
  )

  res.json(payment)
})

export default router
