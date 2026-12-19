import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../lib/api/client'
import { createBill, createHome, createMember } from '../lib/api/mutations'
import type { CreateBillInput, CreateHomeInput, CreateMemberInput } from '../lib/api/types'
import { householdKeys } from './useHouseholdQueries'

export function useCreateHome() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateHomeInput) => createHome(input),
    onSuccess: () => client.invalidateQueries({ queryKey: householdKeys.homes }),
  })
}

export function useCreateMember(homeId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateMemberInput) => createMember(homeId, input),
    onSuccess: () => client.invalidateQueries({ queryKey: householdKeys.home(homeId) }),
  })
}

export function useCreateBill(homeId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ input, key }: { input: CreateBillInput; key: string }) =>
      createBill(homeId, input, key),
    retry: (count, error) =>
      count < 1 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    onSuccess: () => client.invalidateQueries({ queryKey: householdKeys.bills(homeId) }),
  })
}
