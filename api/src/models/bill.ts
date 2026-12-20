import { randomUUID } from 'node:crypto'
import { Schema } from 'mongoose'
import { connection } from '../db.js'
import type { Bill } from '../types.js'
import { shareSchema } from './share.js'

export const billSchema = new Schema<Bill>(
  {
    _id: { type: String, default: () => randomUUID() },
    homeId: { type: String, required: true, ref: 'Home' },
    ownerId: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    totalPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },
    createdAt: {
      type: String,
      required: true,
      default: () => new Date().toISOString(),
    },
    shares: { type: [shareSchema], required: true },
  },
  {
    collection: 'bills',
    strict: 'throw',
    versionKey: false,
    id: false,
    autoIndex: false,
    autoCreate: false,
  },
)

billSchema.index({ homeId: 1, createdAt: -1, _id: -1 })

billSchema.pre('validate', function () {
  const totalShares = this.shares.reduce((total, share) => total + share.amountPaise, 0)
  const shareIds = new Set(this.shares.map((share) => share.id))
  const memberIds = new Set(this.shares.map((share) => share.memberId))

  if (this.shares.length === 0 || totalShares !== this.totalPaise) {
    this.invalidate('shares', 'A bill must have shares that add up to its total')
  }

  if (shareIds.size !== this.shares.length || memberIds.size !== this.shares.length) {
    this.invalidate('shares', 'Each share ID and member must be unique within a bill')
  }
})

export const BillModel = connection.model<Bill>('Bill', billSchema)
