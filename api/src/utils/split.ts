import { randomUUID } from 'node:crypto'
import type { Member, Share } from '../types.js'

// Members must be in insertion order so the first members receive the extra cents.
export function createBillShares(members: Member[], totalCents: number): Share[] {
  if (!Number.isSafeInteger(totalCents)) {
    return []
  }

  const memberCount = members.length
  const baseAmountCents = Math.floor(totalCents / memberCount)
  const remainderCents = totalCents % memberCount

  return members.map((member, index) => {
    const extraCent = index < remainderCents ? 1 : 0

    return {
      id: randomUUID(),
      memberId: member.id,
      memberName: member.name,
      amountCents: baseAmountCents + extraCent,
      paidAt: null,
    }
  })
}
