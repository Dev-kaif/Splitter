import { once } from 'node:events'
import type { Server } from 'node:http'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import type { Connection } from 'mongoose'
import { afterAll, beforeAll } from 'vitest'

let replica: MongoMemoryReplSet
let connection: Connection
let server: Server
let baseURL: string
let sessionCookie: string

beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } })

  // Configure the isolated database before importing modules with shared connections.
  process.env.MONGODB_URI = replica.getUri()
  process.env.MONGODB_DB = 'test'
  process.env.BETTER_AUTH_SECRET = 'test-secret-with-at-least-32-characters'
  process.env.BETTER_AUTH_URL = 'http://localhost'
  process.env.FRONTEND_URL = 'http://localhost:5173'

  const database = await import('../src/db.js')
  connection = database.connection
  await database.initializeDatabase()

  const { createApp } = await import('../src/index.js')
  server = createApp({ frontendURL: 'http://localhost:5173' }).listen(0, '127.0.0.1')
  await once(server, 'listening')

  const address = server.address()
  if (!address || typeof address === 'string') {
    throw new Error('Missing test server address')
  }

  baseURL = `http://127.0.0.1:${address.port}`

  // Endpoint tests use a real authenticated session, just like the web app.
  const signup = await authenticatedFetch('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'http://localhost:5173' },
    body: JSON.stringify({
      name: 'Test User',
      email: 'test@example.com',
      password: 'secure-test-password-123',
    }),
  })

  if (!signup.ok) {
    throw new Error(`Test signup failed: ${await signup.text()}`)
  }

  sessionCookie = signup.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ')
  await signup.arrayBuffer()
})

afterAll(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }

  await connection?.close()
  await replica?.stop()
})

export function testFetch(request: Request) {
  const headers = new Headers(request.headers)
  headers.set('cookie', sessionCookie)

  const { pathname, search } = new URL(request.url)
  const url = `${baseURL}${pathname}${search}`
  return fetch(new Request(url, new Request(request, { headers })))
}

export function authenticatedFetch(path: string, init?: RequestInit) {
  return fetch(`${baseURL}${path}`, init)
}
