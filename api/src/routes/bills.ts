import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { client } from '../db.js'
import { BillModel } from '../models/bill.js'
import { HomeModel } from '../models/home.js'
import type { Bill } from '../types.js'
import { ApiError } from '../utils/error-handler.js'
import { publicBill } from '../utils/responses.js'
import { createBillShares } from '../utils/split.js'
import { createBillSchema } from '../utils/validation.js'

const router = Router()

router.post('/homes/:homeId/bills', async (req, res) => {
  const parsed = createBillSchema.safeParse(req.body)

  if (!parsed.success) {
    throw new ApiError(422, 'Invalid bill details')
  }

  const bill = await client.withSession((session) =>
    session.withTransaction(async () => {
      // Writing the home serializes bill creation with concurrent membership changes.
      const home = await HomeModel.findOneAndUpdate(
        {
          _id: req.params.homeId,
          ownerId: String(res.locals.userId),
          archivedAt: null,
        },
        { $inc: { revision: 1 } },
        { session, returnDocument: 'after', runValidators: true },
      ).lean()

      if (!home) {
        throw new ApiError(404, 'Home not found')
      }

      const activeMembers = home.members.filter((member) => member.archivedAt === null)
      const selection = parsed.data.memberIds
      const selected = selection ? new Set(selection) : undefined
      const members = activeMembers.filter((member) => !selected || selected.has(member.id))
      if (selection && members.length !== selection.length) {
        throw new ApiError(422, 'Select distinct active members of this household')
      }
      if (activeMembers.length === 0) {
        throw new ApiError(422, 'Add at least one active member before creating a bill')
      }

      const { title, totalPaise } = parsed.data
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

      return bill
    }),
  )

  res.status(201).json(publicBill(bill))
})

router.get('/homes/:homeId/bills', async (req, res) => {
  const home = await HomeModel.findOne({
    _id: req.params.homeId,
    ownerId: String(res.locals.userId),
  })

  if (!home) {
    throw new ApiError(404, 'Home not found')
  }

  const homeBills = await BillModel.find({ homeId: home._id })
    .sort({ createdAt: -1, _id: -1 })
    .lean()

  res.json({ bills: homeBills.map(publicBill) })
})

export default router
