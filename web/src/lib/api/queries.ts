import { request } from './client'
import type { BillRecord, BillsResponse, HomeDetails, HomeSummary, HomesResponse } from './types'

export const getHomes = async (): Promise<HomeSummary[]> =>
  (await request<HomesResponse>('/homes')).homes

export const getHome = (homeId: string) =>
  request<HomeDetails>(`/homes/${encodeURIComponent(homeId)}`)

export const getBills = async (homeId: string): Promise<BillRecord[]> =>
  (await request<BillsResponse>(`/homes/${encodeURIComponent(homeId)}/bills`)).bills

export function getBillPage(
  homeId: string,
  filter: string,
  search: string,
  cursor: string | null,
  signal: AbortSignal,
) {
  const params = new URLSearchParams({ limit: '20', filter, search })
  if (cursor) params.set('cursor', cursor)
  return request<BillsResponse & { nextCursor: string | null }>(
    `/homes/${encodeURIComponent(homeId)}/bills?${params}`,
    { signal },
  )
}
