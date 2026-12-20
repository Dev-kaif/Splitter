import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import type { ClientSession } from 'mongodb'
import type { QueryFilter } from 'mongoose'
import { z } from 'zod'
import { inTransaction } from '../db.js'
import { BillModel } from '../models/bill.js'
import { HomeModel } from '../models/home.js'
import type { Bill } from '../types.js'
import { ApiError } from '../utils/error-handler.js'
import { readIdempotencyKey, withIdempotencyKey } from '../utils/idempotency.js'
import { publicBill } from '../utils/responses.js'
import { createBillShares } from '../utils/split.js'
import { createBillSchema } from '../utils/validation.js'

const router = Router()
const billOrder = { createdAt: -1, _id: -1 } as const
const pageQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50),
  filter: z.enum(['All', 'Pending', 'Settled']).default('All'),
  search: z.string().max(2000).default(''),
  cursor: z.string().max(256).optional(),
})
const cursorSchema = z.tuple([z.iso.datetime(), z.string().min(1).max(100)])

function readBillCursor(value: string) {
  try {
    return cursorSchema.parse(JSON.parse(Buffer.from(value, 'base64url').toString('utf8')))
  } catch {
    throw new ApiError(400, 'Invalid bill cursor')
  }
}

function normalizeTitle(value: string) {
  return value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')
}

router.post('/homes/:homeId/bills', async (req, res) => {
  const parsed = createBillSchema.safeParse(req.body)

  if (!parsed.success) {
    throw new ApiError(422, 'Invalid bill details')
  }

  const details = parsed.data
  const key = readIdempotencyKey(req.get('Idempotency-Key'), false)
  const ownerId = String(res.locals.userId)
  const homeId = req.params.homeId

  async function createBill(session: ClientSession) {
    // Writing the home serializes bill creation with concurrent membership changes.
    const home = await HomeModel.findOneAndUpdate(
      {
        _id: homeId,
        ownerId,
        archivedAt: null,
      },
      { $inc: { revision: 1 } },
      { session, returnDocument: 'after', runValidators: true },
    ).lean()

    if (!home) {
      throw new ApiError(404, 'Home not found')
    }

    const activeMembers = home.members.filter((member) => member.archivedAt === null)
    const selection = details.memberIds
    const selected = selection ? new Set(selection) : undefined
    const members = activeMembers.filter((member) => !selected || selected.has(member.id))
    if (selection && members.length !== selection.length) {
      throw new ApiError(422, 'Select distinct active members of this household')
    }
    if (activeMembers.length === 0) {
      throw new ApiError(422, 'Add at least one active member before creating a bill')
    }

    const { title, totalPaise } = details
    const bill: Bill = {
      _id: randomUUID(),
      homeId: home._id,
      ownerId: home.ownerId,
      title,
      totalPaise,
      createdAt: new Date().toISOString(),
      shares: createBillShares(members, totalPaise),
    }

    await new BillModel(bill).save({ session })

    return publicBill(bill)
  }

  const bill = key
    ? await withIdempotencyKey(ownerId, key, 'create-bill', [homeId, req.body], createBill)
    : await inTransaction(createBill)
  res.status(201).json(bill)
})

router.get('/homes/:homeId/bills', async (req, res) => {
  const home = await HomeModel.exists({
    _id: req.params.homeId,
    ownerId: String(res.locals.userId),
  })

  if (!home) {
    throw new ApiError(404, 'Home not found')
  }

  const criteria: QueryFilter<Bill> = { homeId: home._id }
  if (!Object.keys(req.query).length) {
    const bills = await BillModel.find(criteria).sort(billOrder).lean()
    res.json({ bills: bills.map(publicBill) })
    return
  }

  const parsed = pageQuery.safeParse(req.query)
  if (!parsed.success) throw new ApiError(400, 'Invalid bill page options')
  const { limit, filter, search, cursor } = parsed.data
  if (cursor) {
    const [createdAt, id] = readBillCursor(cursor)
    criteria.$or = [{ createdAt: { $lt: createdAt } }, { createdAt, _id: { $lt: id } }]
  }
  const outstanding = { $elemMatch: { paidAt: null, amountPaise: { $gt: 0 } } }
  if (filter === 'Pending') criteria.shares = outstanding
  if (filter === 'Settled') criteria.shares = { $not: outstanding }

  const query = normalizeTitle(search)
  if (query) {
    // Search only titles until we have enough matches, then fetch those bills and their shares.
    const matchingIds: string[] = []
    const titles = BillModel.find(criteria).select('title').sort(billOrder).lean().cursor()
    try {
      for await (const bill of titles) {
        if (normalizeTitle(bill.title).includes(query)) matchingIds.push(bill._id)
        if (matchingIds.length > limit) break
      }
    } finally {
      await titles.close()
    }
    if (!matchingIds.length) {
      res.json({ bills: [], nextCursor: null })
      return
    }
    criteria._id = { $in: matchingIds }
  }

  const bills = await BillModel.find(criteria)
    .sort(billOrder)
    .limit(limit + 1)
    .lean()
  const page = bills.slice(0, limit)
  const last = page.at(-1)
  const nextCursor =
    last && bills.length > limit
      ? Buffer.from(JSON.stringify([last.createdAt, last._id])).toString('base64url')
      : null
  res.json({ bills: page.map(publicBill), nextCursor })
})

export default router
