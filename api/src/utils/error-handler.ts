import type { ErrorRequestHandler, RequestHandler } from 'express'
import { MongoServerError } from 'mongodb'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Not found' })
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof ApiError) {
    res.status(error.status).json({ error: error.message })
    return
  }

  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({ error: 'Invalid JSON body' })
    return
  }

  if (error instanceof MongoServerError && error.code === 11000) {
    res.status(409).json({ error: 'Idempotency key has already been used' })
    return
  }

  console.error(error)
  res.status(500).json({ error: 'Unable to process request' })
}
