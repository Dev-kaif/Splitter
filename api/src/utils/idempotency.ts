import { createHash } from 'node:crypto'
import type { ClientSession } from 'mongodb'
import { db, inTransaction } from '../db.js'
import { ApiError } from './error-handler.js'

export function readIdempotencyKey(header: string | undefined): string
export function readIdempotencyKey(header: string | undefined, required: false): string | undefined
export function readIdempotencyKey(header: string | undefined, required = true) {
  if (header === undefined && !required) return undefined
  const key = header?.trim()
  if (!key || key.length > 128) {
    throw new ApiError(400, 'Idempotency-Key must contain between 1 and 128 characters')
  }
  return key
}

export const paymentRequests = db.collection<{
  _id: string
  hash: string
  expiresAt?: Date
  response?: string | object
}>('paymentRequests')

export async function withIdempotencyKey<Response extends object>(
  ownerId: string,
  key: string,
  operation: string,
  body: unknown,
  apply: (session: ClientSession) => Promise<Response>,
) {
  const id = JSON.stringify([ownerId, key])
  const hash = createHash('sha256')
    .update(JSON.stringify([operation, body]))
    .digest('hex')

  function replay(record: { hash: string; response?: string | object }) {
    if (record.hash !== hash)
      throw new ApiError(422, 'Idempotency key was used for another request')
    if (!record.response) throw new Error('Committed request is missing its response')
    return (
      typeof record.response === 'string' ? JSON.parse(record.response) : record.response
    ) as Response
  }

  try {
    return await inTransaction(async (session) => {
      const existing = await paymentRequests.findOne({ _id: id }, { session })
      if (existing) return replay(existing)

      // Claim the key before applying the operation. Both writes commit together.
      await paymentRequests.insertOne({ _id: id, hash }, { session })
      const response = await apply(session)
      await paymentRequests.updateOne(
        { _id: id },
        {
          $set: {
            response: JSON.stringify(response),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        },
        { session },
      )
      return response
    })
  } catch (error) {
    // Concurrent requests can race on the unique request ID.
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      const committed = await paymentRequests.findOne(
        { _id: id },
        { readPreference: 'primary', readConcern: { level: 'majority' } },
      )
      if (committed) return replay(committed)
    }
    throw error
  }
}
