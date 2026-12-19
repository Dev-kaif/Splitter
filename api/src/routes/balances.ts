import { Router } from 'express'
import { client } from '../db.js'
import { BillModel } from '../models/bill.js'
import { HomeModel } from '../models/home.js'
import { calculateBalances } from '../utils/balances.js'
import { ApiError } from '../utils/error-handler.js'

const router = Router()

router.get('/homes/:homeId/balances', async (req, res) => {
  // Read the home and its bills from one consistent database snapshot.
  const balances = await client.withSession((session) =>
    session.withTransaction(async () => {
      const home = await HomeModel.findOne(
        { _id: req.params.homeId, ownerId: String(res.locals.userId) },
        null,
        { session },
      ).lean()

      if (!home) {
        throw new ApiError(404, 'Home not found')
      }

      const homeBills = await BillModel.find({ homeId: home._id }, null, { session }).lean()

      return calculateBalances(home.members, homeBills)
    }),
  )

  res.json({ balances })
})

export default router
