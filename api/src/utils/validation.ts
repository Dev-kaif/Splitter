import { z } from 'zod'

export const createHomeSchema = z.object({
  name: z.string().trim().min(1).max(100),
})

export const createMemberSchema = createHomeSchema.strict()

export const createBillSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    totalPaise: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  })
  .strict()
