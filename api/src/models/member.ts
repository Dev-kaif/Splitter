import { Schema } from 'mongoose'
import type { Member } from '../types.js'

// Members stay embedded in a home so their insertion order is preserved.
export const memberSchema = new Schema<Member>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    position: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
    joinedAt: String,
    archivedAt: { type: String, default: null },
  },
  { _id: false, id: false, strict: 'throw' },
)
