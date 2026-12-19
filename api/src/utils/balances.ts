import type { Bill, Member } from '../types.js'

export function calculateBalances(members: Member[], homeBills: Bill[]) {
  const outstandingByMember = new Map<string, number>()

  for (const bill of homeBills) {
    for (const share of bill.shares) {
      if (share.paidAt !== null) {
        continue
      }

      const currentBalance = outstandingByMember.get(share.memberId) ?? 0
      const outstandingCents = currentBalance + share.amountCents

      if (!Number.isSafeInteger(outstandingCents)) {
        throw new Error('Invalid outstanding balance')
      }

      outstandingByMember.set(share.memberId, outstandingCents)
    }
  }

  // Keep the response in the same order as the home's members.
  return members.map((member) => ({
    memberId: member.id,
    name: member.name,
    outstandingCents: outstandingByMember.get(member.id) ?? 0,
  }))
}
