import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { client } from '../db.js'
import { HomeModel } from '../models/home.js'
import { ApiError } from '../utils/error-handler.js'
import { normalizeMemberName } from '../utils/member-name.js'
import { createMemberSchema } from '../utils/validation.js'

const router = Router()

router.post('/homes/:homeId/members', async (req, res) => {
  const parsed = createMemberSchema.safeParse(req.body)

  if (!parsed.success) {
    throw new ApiError(400, 'Invalid member name')
  }

  const member = await client.withSession((session) =>
    session.withTransaction(async () => {
      const home = await HomeModel.findOne({
        _id: req.params.homeId,
        ownerId: String(res.locals.userId),
        archivedAt: null,
      }).session(session)

      if (!home) {
        throw new ApiError(404, 'Home not found')
      }

      const normalizedName = normalizeMemberName(parsed.data.name)
      if (home.members.some((item) => normalizeMemberName(item.name) === normalizedName)) {
        throw new ApiError(409, 'A member with this name already exists in this household')
      }

      const member = {
        id: randomUUID(),
        name: parsed.data.name,
        position: home.members.length,
        joinedAt: new Date().toISOString(),
        archivedAt: null,
      }

      // Saving the home validates its embedded members and serializes concurrent additions.
      home.members.push(member)
      home.revision += 1
      await home.save({ session })

      return { ...member, homeId: home._id }
    }),
  )

  res.status(201).json(member)
})

router.patch('/homes/:homeId/members/:memberId', async (req, res) => {
  const archive = req.body?.archive === true
  const name = createMemberSchema.safeParse(req.body)
  if (!archive && !name.success) throw new ApiError(400, 'Invalid member name')

  await client.withSession((session) =>
    session.withTransaction(async () => {
      const home = await HomeModel.findOne({
        _id: req.params.homeId,
        ownerId: String(res.locals.userId),
        archivedAt: null,
      }).session(session)
      const member = home?.members.find(
        (item) => item.id === req.params.memberId && item.archivedAt === null,
      )
      if (!home || !member) throw new ApiError(404, 'Active member not found')

      if (archive) member.archivedAt = new Date().toISOString()
      else if (name.success) {
        const normalizedName = normalizeMemberName(name.data.name)
        const duplicate = home.members.some(
          (item) => item.id !== member.id && normalizeMemberName(item.name) === normalizedName,
        )
        if (duplicate) {
          throw new ApiError(409, 'A member with this name already exists in this household')
        }
        member.name = name.data.name
      }
      home.revision += 1
      await home.save({ session })
    }),
  )
  res.json({ updated: true })
})

export default router
