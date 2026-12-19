import { z } from 'zod'

export const createHomeSchema = z.object({
  name: z.string().trim().min(1).max(100),
})

export const createMemberSchema = createHomeSchema.strict()

export const createBillSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    memberIds: z.array(z.string().min(1)).min(1).optional(),
    totalPaise: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  })
  .strict()
