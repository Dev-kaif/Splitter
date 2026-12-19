import { Schema } from 'mongoose'
import { connection } from '../db.js'

export type PaymentKey = { _id: string; billId: string; shareId: string }

export const paymentKeySchema = new Schema<PaymentKey>(
  {
    _id: { type: String, required: true, trim: true, minlength: 1, maxlength: 128 },
    billId: { type: String, required: true, ref: 'Bill' },
    shareId: { type: String, required: true },
  },
  {
    collection: 'paymentKeys',
    strict: 'throw',
    versionKey: false,
    id: false,
    autoIndex: false,
    autoCreate: false,
  },
)

// The unique _id index prevents a payment key from being used for another share.
export const PaymentKeyModel = connection.model<PaymentKey>('PaymentKey', paymentKeySchema)
