import { toNodeHandler } from 'better-auth/node'
import { Router } from 'express'
import { auth } from '../utils/auth.js'

const router = Router()

router.all('/{*path}', toNodeHandler(auth))

export default router
