import { createConnection } from 'mongoose'

const { MONGODB_URI } = process.env

if (!MONGODB_URI) {
  throw new Error('Set MONGODB_URI in api/.env')
}

// Better Auth uses the native client from the same connection as our Mongoose models.
export const connection = await createConnection(MONGODB_URI, {
  dbName: process.env.MONGODB_DB ?? 'hearth',
}).asPromise()

export const client = connection.getClient()
export const db = client.db(process.env.MONGODB_DB ?? 'hearth')

export async function initializeDatabase() {
  const { HomeModel } = await import('./models/home.js')
  const { BillModel } = await import('./models/bill.js')
  const { PaymentKeyModel } = await import('./models/payment-key.js')

  const { attachLegacyPaymentEvents, paymentRequests, paymentEvents, splitGroupedPaymentEvents } =
    await import('./utils/payment-events.js')
  await paymentRequests.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
  await paymentEvents.createIndex({ ownerId: 1 })
  await HomeModel.createCollection()
  await BillModel.createCollection()
  await PaymentKeyModel.createCollection()

  await HomeModel.createIndexes()
  await BillModel.createIndexes()
  await PaymentKeyModel.createIndexes()
  await splitGroupedPaymentEvents()
  await attachLegacyPaymentEvents()
}
