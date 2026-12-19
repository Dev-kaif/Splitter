import { fromNodeHeaders } from 'better-auth/node'
import type { RequestHandler } from 'express'
import { auth } from '../utils/auth.js'
import { ApiError } from '../utils/error-handler.js'

export const authMiddleware: RequestHandler = async (req, res, next) => {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) })

  if (!session) {
    throw new ApiError(401, 'Unauthorized')
  }

  res.locals.userId = session.user.id
  next()
}
