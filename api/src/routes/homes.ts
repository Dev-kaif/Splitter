import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { HomeModel } from '../models/home.js'

import { ApiError } from '../utils/error-handler.js'
import { createHomeSchema } from '../utils/validation.js'

const router = Router()

router.post('/homes', async (req, res) => {
  const parsed = createHomeSchema.safeParse(req.body)

  if (!parsed.success) {
    throw new ApiError(422, 'Invalid home name')
  }

  const home = {
    _id: randomUUID(),
    ownerId: String(res.locals.userId),
    name: parsed.data.name,
    createdAt: new Date().toISOString(),
    archivedAt: null,
    members: [],
    revision: 0,
  }
  await new HomeModel(home).save()

  res.status(201).json({ id: home._id, name: home.name })
})

router.get('/homes', async (_req, res) => {
  const ownedHomes = await HomeModel.find({ ownerId: String(res.locals.userId), archivedAt: null })
    .sort({ createdAt: -1, _id: 1 })
    .lean()

  res.json({
    homes: ownedHomes.map((home) => ({
      id: home._id,
      name: home.name,
      createdAt: home.createdAt,
    })),
  })
})

router.get('/homes/:homeId', async (req, res) => {
  const home = await HomeModel.findOne({
    _id: req.params.homeId,
    ownerId: String(res.locals.userId),
  }).lean()

  if (!home) {
    throw new ApiError(404, 'Home not found')
  }

  res.json({
    id: home._id,
    name: home.name,
    createdAt: home.createdAt,
    archivedAt: home.archivedAt,
    members: home.members,
  })
})

export default router
