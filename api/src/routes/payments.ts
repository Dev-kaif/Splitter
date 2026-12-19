import { Router } from 'express'
import { z } from 'zod'
import { ApiError } from '../utils/error-handler.js'
import { readIdempotencyKey, withIdempotencyKey } from '../utils/idempotency.js'
import { payShares, paySingleShare, undoPayments } from '../utils/payment-events.js'

const router = Router()

const batchSchema = z
  .array(z.object({ billId: z.string().min(1), shareId: z.string().min(1) }).strict())
  .min(1)
const eventIdSchema = z.string().uuid()
const undoSchema = z.object({ eventId: eventIdSchema }).strict()
const batchUndoSchema = z.object({ eventIds: z.array(eventIdSchema).min(1) }).strict()

router.post('/bills/:billId/shares/:shareId/pay', async (req, res) => {
  const key = readIdempotencyKey(req.get('Idempotency-Key'))
  const ownerId = String(res.locals.userId)
  const target = { billId: req.params.billId, shareId: req.params.shareId }

  const result = await withIdempotencyKey(
    ownerId,
    key,
    'pay-single',
    [target, req.body],
    (session) => paySingleShare(ownerId, target, key, session),
  )

  res.json(result)
})

router.post('/shares/:operation', async (req, res) => {
  const operation = req.params.operation
  if (operation !== 'pay' && operation !== 'undo' && operation !== 'undo-batch') {
    throw new ApiError(404, 'Unknown operation')
  }

  const key = readIdempotencyKey(req.get('Idempotency-Key'))
  const ownerId = String(res.locals.userId)
  const response = await withIdempotencyKey(ownerId, key, operation, req.body, async (session) => {
    if (operation === 'undo') {
      const parsed = undoSchema.safeParse(req.body)
      if (!parsed.success) throw new ApiError(400, 'A payment event ID is required')
      const { eventId } = parsed.data
      return { eventId, changes: await undoPayments(ownerId, [eventId], session) }
    }

    if (operation === 'undo-batch') {
      const parsed = batchUndoSchema.safeParse(req.body)
      if (!parsed.success) throw new ApiError(400, 'Select at least one payment event')
      const eventIds = [...new Set(parsed.data.eventIds)]
      return { changes: await undoPayments(ownerId, eventIds, session) }
    }

    const parsed = batchSchema.safeParse(req.body)
    if (!parsed.success) throw new ApiError(400, 'Select at least one share')
    const targets = parsed.data
    const distinctTargets = new Set(
      targets.map(({ billId, shareId }) => JSON.stringify([billId, shareId])),
    )
    if (distinctTargets.size !== targets.length) throw new ApiError(422, 'Select distinct shares')
    return payShares(ownerId, targets, session)
  })

  res.json(response)
})

export default router
