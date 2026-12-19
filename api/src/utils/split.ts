import { randomUUID } from 'node:crypto'
import type { Member, Share } from '../types.js'

// Members must be in insertion order so the first members receive the extra paise.
export function createBillShares(members: Member[], totalPaise: number): Share[] {
  if (!Number.isSafeInteger(totalPaise)) {
    return []
  }

  const memberCount = members.length
  const baseAmountPaise = Math.floor(totalPaise / memberCount)
  const remainderPaise = totalPaise % memberCount

  return members.map((member, index) => {
    const extraPaisa = index < remainderPaise ? 1 : 0

    return {
      id: randomUUID(),
      memberId: member.id,
      memberName: member.name,
      amountPaise: baseAmountPaise + extraPaisa,
      paidAt: null,
    }
  })
}
