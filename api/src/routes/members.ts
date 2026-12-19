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

  const normalizedName = normalizeMemberName(parsed.data.name)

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

      const nameExists = home.members.some(
        (member) => normalizeMemberName(member.name) === normalizedName,
      )

      if (nameExists) {
        throw new ApiError(409, 'A member with this name already exists in this household')
      }

      const member = {
        id: randomUUID(),
        name: parsed.data.name,
        position: home.members.length,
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

export default router
