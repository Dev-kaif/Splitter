import type { Bill, Share } from '../types.js'

export const publicShare = ({ id, memberId, memberName, amountCents, paidAt }: Share) => ({
  id,
  memberId,
  memberName,
  amountCents,
  paidAt,
})

export const publicBill = (bill: Bill) => ({
  id: bill._id,
  homeId: bill.homeId,
  title: bill.title,
  totalCents: bill.totalCents,
  createdAt: bill.createdAt,
  shares: bill.shares.map(publicShare),
})
