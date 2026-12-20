import { describe, expect, it } from 'vitest'
import { type Bill, call, createBill, createHome } from './helpers'

it('pages bills with tied timestamps and applies search and status before the limit', async () => {
  const { homeId } = await createHome(['Asha'])
  const path = `/api/homes/${homeId}/bills`
  const created = []
  for (const title of ['Rent', 'Water   Ａ', 'Water B', 'Water C']) {
    const result = await call<Bill>('POST', path, { body: { title, totalPaise: 100 } })
    expect(result.status).toBe(201)
    created.push(result.body)
  }
  const { db } = await import('../src/db.js')
  await db
    .collection('bills')
    .updateMany({ homeId }, { $set: { createdAt: '2026-01-01T00:00:00.000Z' } })
  const paid = created.find((bill) => bill.title === 'Water B')
  const share = paid?.shares[0]
  if (!paid || !share) throw new Error('Expected a bill to pay')
  const payment = await call('POST', `/api/bills/${paid.id}/shares/${share.id}/pay`, {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
  })
  expect(payment.status).toBe(200)

  type Page = { bills: Bill[]; nextCursor: string | null }
  const first = await call<Page>('GET', `${path}?limit=1&filter=Pending&search=water`)
  expect(first.status).toBe(200)
  expect(first.body.bills).toHaveLength(1)
  expect(first.body.nextCursor).toBeTruthy()
  const second = await call<Page>(
    'GET',
    `${path}?limit=1&filter=Pending&search=water&cursor=${first.body.nextCursor}`,
  )
  expect(second.status).toBe(200)
  expect(second.body.nextCursor).toBeNull()
  expect([...first.body.bills, ...second.body.bills].map((bill) => bill.title).sort()).toEqual([
    'Water   Ａ',
    'Water C',
  ])
  const settled = await call<Page>('GET', `${path}?limit=1&filter=Settled&search=water`)
  expect(settled.body.bills.map((bill) => bill.id)).toEqual([paid.id])
  const normalized = await call<Page>('GET', `${path}?limit=1&search=water%20a`)
  expect(normalized.body.bills.map((bill) => bill.title)).toEqual(['Water   Ａ'])
  expect((await call('GET', `${path}?limit=1&cursor=invalid`)).status).toBe(400)
})

describe('create a bill', () => {
  it('splits an even amount equally', async () => {
    const { homeId } = await createHome(['Asha', 'Ben', 'Chitra'])

    const bill = await createBill(homeId, 3000)

    expect(bill.status).toBe(201)
    expect(bill.body.shares.map((share) => share.amountPaise)).toEqual([1000, 1000, 1000])
  })

  it('gives the extra paise to the first members, in the order they were added', async () => {
    const { homeId, members } = await createHome(['Asha', 'Ben', 'Chitra'])

    const bill = await createBill(homeId, 1000)

    expect(bill.status).toBe(201)
    expect(bill.body.shares.map((share) => share.memberId)).toEqual(members.map((m) => m.id))
    expect(bill.body.shares.map((share) => share.amountPaise)).toEqual([334, 333, 333])
  })

  it('always makes the shares add up to the total', async () => {
    const { homeId } = await createHome(['Asha', 'Ben', 'Chitra', 'Dev', 'Esha', 'Farid', 'Gita'])

    const bill = await createBill(homeId, 100001)

    const sum = bill.body.shares.reduce((total, share) => total + share.amountPaise, 0)
    expect(sum).toBe(100001)
  })

  it('gives the whole amount to a home with one member', async () => {
    const { homeId } = await createHome(['Asha'])

    const bill = await createBill(homeId, 4999)

    expect(bill.body.shares.map((share) => share.amountPaise)).toEqual([4999])
  })

  it('starts every share as unpaid', async () => {
    const { homeId } = await createHome(['Asha', 'Ben'])

    const bill = await createBill(homeId, 500)

    expect(bill.body.shares.every((share) => share.paidAt === null)).toBe(true)
  })

  it('rejects a home with no members', async () => {
    const { homeId } = await createHome([])

    const bill = await createBill(homeId, 1000)

    expect(bill.status).toBe(422)
  })

  it.each([0, -100, 10.5, '1000', null])('rejects the amount %j', async (totalPaise) => {
    const { homeId } = await createHome(['Asha', 'Ben'])

    const bill = await call('POST', `/api/homes/${homeId}/bills`, {
      body: { title: 'Rent', totalPaise },
    })

    expect(bill.status).toBe(422)
  })

  it('returns 404 when the home does not exist', async () => {
    const bill = await createBill('does-not-exist', 1000)

    expect(bill.status).toBe(404)
  })
})

it('creates one bill for concurrent retries and rejects the same key with another body', async () => {
  const { homeId } = await createHome(['Asha'])
  const path = `/api/homes/${homeId}/bills`
  const headers = { 'Idempotency-Key': crypto.randomUUID() }
  const body = { title: 'Water', totalPaise: 100 }
  const [first, retry] = await Promise.all([
    call('POST', path, { headers, body }),
    call('POST', path, { headers, body }),
  ])

  expect(first.status).toBe(201)
  expect(retry).toEqual(first)
  expect((await call('POST', path, { headers, body: { ...body, totalPaise: 200 } })).status).toBe(
    422,
  )
  const result = await call<{ bills: unknown[] }>('GET', path)
  expect(result.body.bills).toHaveLength(1)
})
