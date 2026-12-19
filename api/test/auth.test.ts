import { expect, it } from 'vitest'
import { authenticatedFetch } from './setup.js'

it('rejects unauthenticated API requests', async () => {
  const response = await authenticatedFetch('/api/homes')
  expect(response.status).toBe(401)
  expect(await response.json()).toEqual({ error: 'Unauthorized' })
})

it('supports signup, MongoDB sessions and home ownership', async () => {
  async function signUp() {
    const response = await authenticatedFetch('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost:5173' },
      body: JSON.stringify({
        name: 'Test User',
        email: `${crypto.randomUUID()}@example.com`,
        password: 'secure-test-password-123',
      }),
    })
    expect(response.status).toBe(200)
    const cookie = response.headers
      .getSetCookie()
      .map((value) => value.split(';')[0])
      .join('; ')
    expect(cookie).toContain('session_token')
    return cookie
  }
  const cookie = await signUp()
  const created = await authenticatedFetch('/api/homes', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Private Home' }),
  })
  expect(created.status).toBe(201)
  const home = (await created.json()) as { id: string }
  const detail = await authenticatedFetch(`/api/homes/${home.id}`, { headers: { cookie } })
  expect(detail.status).toBe(200)
  const otherCookie = await signUp()
  const forbidden = await authenticatedFetch(`/api/homes/${home.id}`, {
    headers: { cookie: otherCookie },
  })
  expect(forbidden.status).toBe(404)
})
