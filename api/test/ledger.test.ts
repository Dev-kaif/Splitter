import { expect, it } from 'vitest'
import type { Bill as BillDocument, Home } from '../src/types.js'
import { type Bill, call, createHome } from './helpers'

it('splits selected members in household order and reverses recorded payments', async () => {
  const { homeId, members } = await createHome(['Asha', 'Ben', 'Cara'])
  const [asha, ben, cara] = members
  if (!asha || !ben || !cara) throw new Error('Missing test members')
  const created = await call<Bill>('POST', `/api/homes/${homeId}/bills`, {
    body: { title: 'Water', totalPaise: 101, memberIds: [cara.id, asha.id] },
  })
  expect(created.status).toBe(201)
  expect(created.body.shares.map((share) => [share.memberId, share.amountPaise])).toEqual([
    [asha.id, 51],
    [cara.id, 50],
  ])

  const targets = created.body.shares.map((share) => ({
    billId: created.body.id,
    shareId: share.id,
  }))
  type Result = { eventId: string; changes: { changed: boolean }[] }
  const mark = (key: string, body: unknown = targets) =>
    call<Result>('POST', '/api/shares/pay', { body, headers: { 'Idempotency-Key': key } })
  const undoEvent = (key: string, eventId: string) =>
    call<Result>('POST', '/api/shares/undo', {
      body: { eventId },
      headers: { 'Idempotency-Key': key },
    })

  expect((await call('POST', '/api/shares/pay', { body: targets })).status).toBe(400)
  expect((await call('POST', '/api/shares/undo', { body: {} })).status).toBe(400)

  const [pay, concurrent] = await Promise.all([mark('batch'), mark('batch')])
  expect(pay.status).toBe(200)
  expect(concurrent).toEqual(pay)
  expect(pay.body.changes.map((share) => share.changed)).toEqual([true, true])
  expect((await mark('batch', targets.slice(0, 1))).status).toBe(422)
  const alreadyPaid = await mark('another-batch')
  expect(alreadyPaid.body.changes.map((share) => share.changed)).toEqual([false, false])

  const undo = await undoEvent('undo', pay.body.eventId)
  expect(undo.status).toBe(200)
  expect(undo.body.changes.map((share) => share.changed)).toEqual([true, true])
  expect(await undoEvent('undo', pay.body.eventId)).toEqual(undo)
  expect((await undoEvent('undo', alreadyPaid.body.eventId)).status).toBe(422)
  const noOp = await undoEvent('second-undo', pay.body.eventId)
  expect(noOp.body.changes.map((share) => share.changed)).toEqual([false, false])
  expect(await mark('batch')).toEqual(pay)

  const balances = await call<{ balances: { outstandingPaise: number }[] }>(
    'GET',
    `/api/homes/${homeId}/balances`,
  )
  expect(balances.body.balances.map((balance) => balance.outstandingPaise)).toEqual([51, 0, 50])

  const paidAgain = await mark('new-payment')
  expect(paidAgain.body.eventId).not.toBe(pay.body.eventId)
  const staleUndo = await undoEvent('stale-undo', pay.body.eventId)
  expect(staleUndo.body.changes.map((share) => share.changed)).toEqual([false, false])
})

it('rejects a batch containing both paid and pending shares without changing either', async () => {
  const { homeId } = await createHome(['Asha', 'Ben'])
  const bill = await call<Bill>('POST', `/api/homes/${homeId}/bills`, {
    body: { title: 'Electricity', totalPaise: 200 },
  })
  const targets = bill.body.shares.map((share) => ({
    billId: bill.body.id,
    shareId: share.id,
  }))
  const firstTarget = targets[0]
  const secondTarget = targets[1]
  if (!firstTarget || !secondTarget) throw new Error('Missing test shares')

  const mark = (key: string, shares: typeof targets) =>
    call<{ changes: { changed: boolean }[] }>('POST', '/api/shares/pay', {
      body: shares,
      headers: { 'Idempotency-Key': key },
    })

  expect((await mark('first-share', [firstTarget])).status).toBe(200)
  expect((await mark('mixed-shares', targets)).status).toBe(409)

  const current = await call<{ bills: Bill[] }>('GET', `/api/homes/${homeId}/bills`)
  const currentShares = current.body.bills[0]?.shares
  expect(Boolean(currentShares?.[0]?.paidAt)).toBe(true)
  expect(Boolean(currentShares?.[1]?.paidAt)).toBe(false)

  const pendingPayment = await mark('second-share', [secondTarget])
  expect(pendingPayment.status).toBe(200)
  expect(pendingPayment.body.changes.map((share) => share.changed)).toEqual([true])
})

it('undoes only the selected share from a batch payment', async () => {
  const { homeId } = await createHome(['Asha', 'Ben'])
  const bill = await call<Bill>('POST', `/api/homes/${homeId}/bills`, {
    body: { title: 'Electricity', totalPaise: 200 },
  })
  const targets = bill.body.shares.map((share) => ({
    billId: bill.body.id,
    shareId: share.id,
  }))
  const mark = await call<{
    eventId: string
    changes: { changed: boolean; paymentEventId?: string }[]
  }>('POST', '/api/shares/pay', {
    body: targets,
    headers: { 'Idempotency-Key': 'share-selective-undo-pay' },
  })
  const firstShareEventId = mark.body.changes[0]?.paymentEventId
  if (!firstShareEventId) throw new Error('Missing individual payment event')

  const undoShare = await call<{ changes: { changed: boolean }[] }>('POST', '/api/shares/undo', {
    body: { eventId: firstShareEventId },
    headers: { 'Idempotency-Key': 'share-selective-undo' },
  })
  expect(undoShare.body.changes.map((share) => share.changed)).toEqual([true])

  const current = await call<{ bills: Bill[] }>('GET', `/api/homes/${homeId}/bills`)
  expect(current.body.bills[0]?.shares.map((share) => Boolean(share.paidAt))).toEqual([false, true])

  const undoBatch = await call<{ changes: { changed: boolean }[] }>('POST', '/api/shares/undo', {
    body: { eventId: mark.body.eventId },
    headers: { 'Idempotency-Key': 'share-selective-undo-batch' },
  })
  expect(undoBatch.body.changes.map((share) => share.changed)).toEqual([false, true])
})

it('splits old grouped payment events so each share can be undone independently', async () => {
  const { homeId } = await createHome(['Asha', 'Ben'])
  const bill = await call<Bill>('POST', `/api/homes/${homeId}/bills`, {
    body: { title: 'Electricity', totalPaise: 200 },
  })
  const targets = bill.body.shares.map((share) => ({
    billId: bill.body.id,
    shareId: share.id,
  }))
  const groupEventId = crypto.randomUUID()
  const { BillModel } = await import('../src/models/bill.js')
  const { HomeModel } = await import('../src/models/home.js')
  const { paymentEvents } = await import('../src/utils/payment-events.js')
  const { splitGroupedPaymentEvents } = await import('../src/utils/migrate-payment-events.js')
  const paidAt = new Date().toISOString()
  await BillModel.updateOne(
    { _id: bill.body.id },
    {
      $set: {
        'shares.0.paidAt': paidAt,
        'shares.0.idempotencyKey': 'legacy-batch-first',
        'shares.0.paymentEventId': groupEventId,
        'shares.1.paidAt': paidAt,
        'shares.1.idempotencyKey': 'legacy-batch-second',
        'shares.1.paymentEventId': groupEventId,
      },
    },
  )
  await paymentEvents.insertOne({
    _id: groupEventId,
    ownerId: (await HomeModel.findById(homeId).lean())?.ownerId ?? '',
    shares: targets,
    undone: false,
  })
  await splitGroupedPaymentEvents()

  const migrated = await BillModel.findById(bill.body.id).lean()
  const firstEventId = migrated?.shares[0]?.paymentEventId
  const secondEventId = migrated?.shares[1]?.paymentEventId
  expect(firstEventId).toEqual(expect.any(String))
  expect(secondEventId).toEqual(expect.any(String))
  expect(firstEventId).not.toBe(secondEventId)

  const firstUndo = await call<{ changes: { changed: boolean }[] }>('POST', '/api/shares/undo', {
    headers: { 'Idempotency-Key': 'legacy-group-first-undo' },
    body: { eventId: firstEventId },
  })
  expect(firstUndo.body.changes.map((share) => share.changed)).toEqual([true])

  const afterFirstUndo = await BillModel.findById(bill.body.id).lean()
  expect(afterFirstUndo?.shares.map((share) => Boolean(share.paidAt))).toEqual([false, true])
})

it('preserves archived members’ bill history and excludes them from new bills', async () => {
  const { homeId, members } = await createHome(['Asha', 'Ben'])
  const member = members[0]
  if (!member) throw new Error('Missing test member')
  const old = await call<Bill>('POST', `/api/homes/${homeId}/bills`, {
    body: { title: 'Old', totalPaise: 100 },
  })
  expect(old.status).toBe(201)

  const url = `/api/homes/${homeId}/members/${member.id}`
  expect((await call('PATCH', url, { body: { name: 'Asha Rao' } })).status).toBe(200)
  expect((await call('PATCH', url, { body: { archive: true } })).status).toBe(200)
  const next = await call<Bill>('POST', `/api/homes/${homeId}/bills`, {
    body: { title: 'New', totalPaise: 100 },
  })
  expect(next.status).toBe(201)
  expect(next.body.shares.map((share) => share.memberId)).toEqual([members[1]?.id])
  const history = await call<{ bills: Bill[] }>('GET', `/api/homes/${homeId}/bills`)
  expect(history.body.bills.find((bill) => bill.id === old.body.id)?.shares).toEqual(
    old.body.shares,
  )
})

it('gives previously recorded payments an event ID without changing their paid timestamp', async () => {
  const { homeId } = await createHome(['Asha'])
  const bill = await call<Bill>('POST', `/api/homes/${homeId}/bills`, {
    body: { title: 'Water', totalPaise: 100 },
  })
  const share = bill.body.shares[0]
  if (!share) throw new Error('Missing test share')

  const { BillModel } = await import('../src/models/bill.js')
  const { attachLegacyPaymentEvents } = await import('../src/utils/migrate-payment-events.js')
  const paidAt = '2026-12-19T12:00:00.000Z'
  const { db } = await import('../src/db.js')
  await db.collection<BillDocument>('bills').updateOne(
    { _id: bill.body.id },
    {
      $set: { 'shares.0.paidAt': paidAt, 'shares.0.idempotencyKey': 'legacy-payment' },
    },
  )

  await attachLegacyPaymentEvents()
  const migrated = await BillModel.findById(bill.body.id).lean()
  const eventId = migrated?.shares[0]?.paymentEventId
  expect(eventId).toEqual(expect.any(String))
  expect(migrated?.shares[0]?.paidAt).toBe(paidAt)
  await attachLegacyPaymentEvents()
  expect((await BillModel.findById(bill.body.id).lean())?.shares[0]?.paymentEventId).toBe(eventId)

  const undone = await call<{ changes: { changed: boolean }[] }>('POST', '/api/shares/undo', {
    headers: { 'Idempotency-Key': 'undo-legacy' },
    body: { eventId },
  })
  expect(undone.status).toBe(200)
  expect(undone.body.changes[0]?.changed).toBe(true)
})

it('replays a single payment after undo and rejects reuse across payment routes', async () => {
  const { homeId } = await createHome(['Asha'])
  const bill = await call<Bill>('POST', `/api/homes/${homeId}/bills`, {
    body: { title: 'Internet', totalPaise: 100 },
  })
  const shareId = bill.body.shares[0]?.id
  const path = `/api/bills/${bill.body.id}/shares/${shareId}/pay`
  const headers = { 'Idempotency-Key': crypto.randomUUID() }
  const first = await call<{ paymentEventId: string }>('POST', path, { headers })

  expect(first.status).toBe(200)
  expect(
    (
      await call('POST', '/api/shares/undo', {
        headers,
        body: { eventId: first.body.paymentEventId },
      })
    ).status,
  ).toBe(422)
  expect(
    (
      await call('POST', '/api/shares/undo', {
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: { eventId: first.body.paymentEventId },
      })
    ).status,
  ).toBe(200)
  expect(await call('POST', path, { headers })).toEqual(first)

  const current = await call<{ bills: Bill[] }>('GET', `/api/homes/${homeId}/bills`)
  expect(current.body.bills[0]?.shares[0]?.paidAt).toBeNull()
})

it('validates every undo target before applying a batch and replays the successful result', async () => {
  const { homeId } = await createHome(['Asha', 'Ben'])
  const bill = await call<Bill>('POST', `/api/homes/${homeId}/bills`, {
    body: { title: 'Internet', totalPaise: 100 },
  })
  const pay = await call<{ changes: { paymentEventId: string }[] }>('POST', '/api/shares/pay', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: bill.body.shares.map(({ id }) => ({ billId: bill.body.id, shareId: id })),
  })
  const eventIds = pay.body.changes.map(({ paymentEventId }) => paymentEventId)
  const headers = { 'Idempotency-Key': crypto.randomUUID() }
  const undo = (ids: string[]) =>
    call<{ changes: { changed: boolean }[] }>('POST', '/api/shares/undo-batch', {
      headers,
      body: { eventIds: ids },
    })

  expect((await undo([...eventIds, crypto.randomUUID()])).status).toBe(404)
  const [first, retry] = await Promise.all([undo(eventIds), undo(eventIds)])
  expect(first.status).toBe(200)
  expect(first.body.changes.map(({ changed }) => changed)).toEqual([true, true])
  expect(retry).toEqual(first)
})

it('keeps zero-paise shares in the split without recording payments for them', async () => {
  const { homeId } = await createHome(['Asha', 'Ben'])
  const bill = await call<Bill>('POST', `/api/homes/${homeId}/bills`, {
    body: { title: 'Remainder', totalPaise: 1 },
  })
  expect(bill.body.shares.map(({ amountPaise }) => amountPaise)).toEqual([1, 0])
  const pay = await call<{ changes: { changed: boolean; paidAt: string | null }[] }>(
    'POST',
    '/api/shares/pay',
    {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      body: bill.body.shares.map(({ id }) => ({ billId: bill.body.id, shareId: id })),
    },
  )
  expect(pay.status).toBe(200)
  expect(pay.body.changes.map(({ changed }) => changed)).toEqual([true, false])
  expect(pay.body.changes[1]?.paidAt).toBeNull()
})

it('migrates legacy amounts on startup without changing numeric values or losing shares', async () => {
  const { homeId } = await createHome(['Asha', 'Ben'])
  const { db, initializeDatabase } = await import('../src/db.js')
  const billId = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  const home = await db.collection<Home>('homes').findOne({ _id: homeId })
  if (!home) throw new Error('Missing test home')
  type LegacyShare = Omit<BillDocument['shares'][number], 'amountPaise'> & { amountCents: number }
  type LegacyBill = Omit<BillDocument, 'totalPaise' | 'shares'> & {
    totalCents: number
    shares: LegacyShare[]
  }
  await db.collection<LegacyBill>('bills').insertOne({
    _id: billId,
    homeId,
    ownerId: home.ownerId,
    title: 'Legacy water bill',
    totalCents: 101,
    createdAt,
    shares: home.members.map(({ id, name }, index) => ({
      id: crypto.randomUUID(),
      memberId: id,
      memberName: name,
      amountCents: 51 - index,
      paidAt: null,
    })),
  })

  await initializeDatabase()
  const path = `/api/homes/${homeId}/bills`
  const first = await call<{ bills: Bill[] }>('GET', path)
  expect(first.body.bills[0]?.totalPaise).toBe(101)
  expect(first.body.bills[0]?.shares.map(({ amountPaise }) => amountPaise)).toEqual([51, 50])
  await initializeDatabase()
  expect(await call('GET', path)).toEqual(first)
})
