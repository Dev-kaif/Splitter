export type Member = {
  id: string
  name: string
  position: number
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
  amountCents: number
  paidAt: string | null
  idempotencyKey?: string
}

export type Bill = {
  _id: string
  homeId: string
  ownerId: string
  title: string
  totalCents: number
  createdAt: string
  shares: Share[]
}
