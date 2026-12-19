import type { ClientSession } from 'mongodb'
import { createConnection } from 'mongoose'

const { MONGODB_URI, MONGODB_DB = 'hearth' } = process.env

if (!MONGODB_URI) {
  throw new Error('Set MONGODB_URI in api/.env')
}

// Better Auth uses the native client from the same connection as our Mongoose models.
export const connection = await createConnection(MONGODB_URI, {
  dbName: MONGODB_DB,
}).asPromise()

export const client = connection.getClient()
export const db = client.db(MONGODB_DB)

export function inTransaction<Result>(work: (session: ClientSession) => Promise<Result>) {
  return client.withSession((session) =>
    session.withTransaction(() => work(session), {
      readConcern: { level: 'snapshot' },
      writeConcern: { w: 'majority' },
      readPreference: 'primary',
    }),
  )
}

export async function initializeDatabase() {
  const { HomeModel } = await import('./models/home.js')
  const { BillModel } = await import('./models/bill.js')
  const { PaymentKeyModel } = await import('./models/payment-key.js')

  const { paymentRequests } = await import('./utils/idempotency.js')
  const { migrateBillAmountsToINR } = await import('./utils/migrate-inr.js')
  const { paymentEvents } = await import('./utils/payment-events.js')
  const { attachLegacyPaymentEvents, splitGroupedPaymentEvents } =
    await import('./utils/migrate-payment-events.js')
  await paymentRequests.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
  await paymentEvents.createIndex({ ownerId: 1 })
  await HomeModel.createCollection()
  await BillModel.createCollection()
  await PaymentKeyModel.createCollection()

  await HomeModel.createIndexes()
  await BillModel.createIndexes()
  await PaymentKeyModel.createIndexes()
  await migrateBillAmountsToINR(db)
  await splitGroupedPaymentEvents()
  await attachLegacyPaymentEvents()
}
