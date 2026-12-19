import { Schema } from 'mongoose'
import type { Share } from '../types.js'

export const shareSchema = new Schema<Share>(
  {
    id: { type: String, required: true },
    memberId: { type: String, required: true },
    memberName: { type: String, required: true, trim: true, maxlength: 100 },
    amountPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
    paidAt: { type: String, default: null },
    paymentEventId: String,
    idempotencyKey: { type: String, trim: true, minlength: 1, maxlength: 128 },
  },
  { _id: false, id: false, strict: 'throw' },
)

shareSchema.pre('validate', function () {
  if ((this.paidAt !== null) !== (this.idempotencyKey !== undefined)) {
    this.invalidate(
      'paidAt',
      'A paid share must have an idempotency key, and an unpaid share must not',
    )
  }
})
