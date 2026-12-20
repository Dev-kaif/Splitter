import { z } from 'zod'

const ledgerName = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^\p{L}/u, 'Must start with a letter')

export const createHomeSchema = z.object({
  name: ledgerName,
})

export const createMemberSchema = createHomeSchema.strict()

export const createBillSchema = z
  .object({
    title: ledgerName,
    memberIds: z.array(z.string().min(1)).min(1).optional(),
    totalPaise: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  })
  .strict()
