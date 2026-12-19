import type { BillRecord } from './api/types'

type MemberTotals = { paid: bigint; pending: bigint }

export function totalsByMember(bills: BillRecord[]) {
  const totals = new Map<string, MemberTotals>()

  for (const { shares } of bills) {
    for (const share of shares) {
      const member = totals.get(share.memberId) ?? { paid: 0n, pending: 0n }
      if (share.paidAt) member.paid += BigInt(share.amountPaise)
      else member.pending += BigInt(share.amountPaise)
      totals.set(share.memberId, member)
    }
  }

  return totals
}

export function percentage(paid: bigint, total: bigint) {
  return total > 0n ? Number((paid * 100n + total / 2n) / total) : 0
}
