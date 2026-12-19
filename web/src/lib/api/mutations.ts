import { request } from './client'
import type {
  CreateBillInput,
  BillRecord,
  CreatedHome,
  CreatedMember,
  CreateHomeInput,
  CreateMemberInput,
} from './types'

export const createHome = (input: CreateHomeInput) => {
  return request<CreatedHome>('/homes', { method: 'POST', body: JSON.stringify(input) })
}

export const createMember = (homeId: string, input: CreateMemberInput) => {
  return request<CreatedMember>(`/homes/${encodeURIComponent(homeId)}/members`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export const createBill = (homeId: string, input: CreateBillInput, key: string) => {
  return request<BillRecord>(`/homes/${encodeURIComponent(homeId)}/bills`, {
    method: 'POST',
    headers: { 'Idempotency-Key': key },
    body: JSON.stringify(input),
  })
}
