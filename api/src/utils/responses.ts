import type { Bill, Share } from '../types.js'

export const publicShare = ({
  id,
  memberId,
  memberName,
  amountPaise,
  paidAt,
  paymentEventId,
}: Share) => ({
  id,
  memberId,
  memberName,
  amountPaise,
  paidAt,
  paymentEventId,
})

export const publicBill = (bill: Bill) => ({
  id: bill._id,
  homeId: bill.homeId,
  title: bill.title,
  totalPaise: bill.totalPaise,
  createdAt: bill.createdAt,
  shares: bill.shares.map(publicShare),
})
