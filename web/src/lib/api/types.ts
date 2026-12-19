export type HomeSummary = {
  id: string
  name: string
  createdAt: string
}

export type HomeMember = {
  id: string
  name: string
  position: number
  joinedAt?: string
  archivedAt: string | null
}

export type HomeDetails = HomeSummary & {
  archivedAt: string | null
  members: HomeMember[]
}

export type CreatedHome = {
  id: string
  name: string
}

export type CreatedMember = {
  id: string
  homeId: string
  name: string
  position: number
}

export type BillShare = {
  id: string
  memberId: string
  memberName: string
  amountPaise: number
  paidAt: string | null
  paymentEventId?: string
}

export type CreatedBillShare = Omit<BillShare, 'memberName'>

export type CreatedBill = {
  id: string
  homeId: string
  title: string
  totalPaise: number
  shares: CreatedBillShare[]
}

export type BillRecord = {
  id: string
  title: string
  totalPaise: number
  createdAt: string
  shares: BillShare[]
}

export type PaidShare = {
  id: string
  memberId: string
  amountPaise: number
  paidAt: string
}

export type Balance = {
  memberId: string
  name: string
  outstandingPaise: number
}

export type HomesResponse = {
  homes: HomeSummary[]
}

export type BillsResponse = {
  bills: BillRecord[]
}

export type BalancesResponse = {
  balances: Balance[]
}

export type CreateHomeInput = {
  name: string
}

export type CreateMemberInput = {
  name: string
}

export type CreateBillInput = {
  memberIds?: string[]
  title: string
  totalPaise: number
}
