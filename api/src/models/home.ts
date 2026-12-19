import { randomUUID } from 'node:crypto'
import { Schema } from 'mongoose'
import { connection } from '../db.js'
import type { Home } from '../types.js'
import { memberSchema } from './member.js'

export const homeSchema = new Schema<Home>(
  {
    _id: { type: String, default: () => randomUUID() },
    ownerId: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    createdAt: { type: String, default: () => new Date().toISOString(), required: true },
    archivedAt: { type: String, default: null },
    members: { type: [memberSchema], default: [] },
    revision: { type: Number, default: 0, min: 0, validate: Number.isSafeInteger },
  },
  {
    collection: 'homes',
    strict: 'throw',
    versionKey: false,
    id: false,
    autoIndex: false,
    autoCreate: false,
  },
)

homeSchema.index({ ownerId: 1, createdAt: -1 })

homeSchema.pre('validate', function () {
  const memberIds = new Set(this.members.map((member) => member.id))
  const positions = new Set(this.members.map((member) => member.position))

  if (memberIds.size !== this.members.length || positions.size !== this.members.length) {
    this.invalidate('members', 'Member IDs and positions must be unique within a home')
  }
})

export const HomeModel = connection.model<Home>('Home', homeSchema)
