export type Member = {
  id: string
  name: string
  position: number
  joinedAt?: string
  archivedAt: string | null
}

export type Home = {
  _id: string
  ownerId: string
  name: string
  createdAt: string
  archivedAt: string | null
  members: Member[]
  revision: number
}

export type Share = {
  id: string
  memberId: string
  memberName: string
  amountPaise: number
  paidAt: string | null
  idempotencyKey?: string
  paymentEventId?: string
}

export type Bill = {
  _id: string
  homeId: string
  ownerId: string
  title: string
  totalPaise: number
  createdAt: string
  shares: Share[]
}
