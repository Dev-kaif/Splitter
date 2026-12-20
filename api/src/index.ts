import cors from 'cors'
import express from 'express'
import { authMiddleware } from './middleware/authorize.js'
import authRoutes from './routes/auth.js'
import balancesRoutes from './routes/balances.js'
import billsRoutes from './routes/bills.js'
import homesRoutes from './routes/homes.js'
import membersRoutes from './routes/members.js'
import paymentsRoutes from './routes/payments.js'
import { errorHandler, notFoundHandler } from './utils/error-handler.js'
import { normalizeOrigin } from './utils/origin.js'

export function createApp(options: { frontendURL: string }) {
  const app = express()

  app.use(cors({ origin: normalizeOrigin(options.frontendURL), credentials: true }))

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/api/auth', authRoutes)

  app.use(express.json({ limit: '100kb' }))

  app.use('/api', authMiddleware)
  app.use('/api', homesRoutes)
  app.use('/api', membersRoutes)
  app.use('/api', billsRoutes)
  app.use('/api', paymentsRoutes)
  app.use('/api', balancesRoutes)

  app.use(notFoundHandler)

  app.use(errorHandler)

  return app
}
