import { mongodbAdapter } from '@better-auth/mongo-adapter'
import { betterAuth } from 'better-auth'
import { client, db } from '../db.js'
import { normalizeOrigin } from './origin.js'

const { BETTER_AUTH_SECRET } = process.env

if (!BETTER_AUTH_SECRET || BETTER_AUTH_SECRET.length < 32) {
  throw new Error('Set BETTER_AUTH_SECRET (at least 32 characters) in api/.env')
}

export const auth = betterAuth({
  database: mongodbAdapter(db, { client }),
  secret: BETTER_AUTH_SECRET,
  baseURL: normalizeOrigin(
    process.env.BETTER_AUTH_URL ?? `http://localhost:${process.env.PORT ?? 8787}`,
  ),
  trustedOrigins: [normalizeOrigin(process.env.FRONTEND_URL ?? 'http://localhost:5173')],
  emailAndPassword: { enabled: true },
})
