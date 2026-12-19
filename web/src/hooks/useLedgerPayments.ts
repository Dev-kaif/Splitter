import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { toast } from 'sonner'
import { ApiError, request } from '../lib/api/client'
import { householdKeys } from './useHouseholdQueries'

type ShareTarget = { billId: string; shareId: string }
type PaymentResponse = {
  eventId: string
  changes: (ShareTarget & { paidAt: string | null; changed: boolean })[]
}

export function useLedgerPayments(homeId: string | undefined) {
  const client = useQueryClient()
  const attempts = useRef(new Map<string, string>())
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: householdKeys.bills(homeId ?? '') }),
      client.invalidateQueries({ queryKey: householdKeys.balances(homeId ?? '') }),
    ])

  async function send(operation: 'pay' | 'undo', body: string) {
    const attempt = JSON.stringify([operation, body])
    const key = attempts.current.get(attempt) ?? crypto.randomUUID()
    attempts.current.set(attempt, key)

    try {
      const result = await request<PaymentResponse>(`/shares/${operation}`, {
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body,
      })
      attempts.current.delete(attempt)
      return result
    } catch (error) {
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
        attempts.current.delete(attempt)
      }
      throw error
    }
  }

  const mutation = useMutation({
    mutationFn: ({ operation, body }: { operation: 'pay' | 'undo'; body: string }) =>
      send(operation, body),
    retry: (failureCount, error) =>
      failureCount < 1 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    onSuccess: async (result, { operation }) => {
      await refresh()
      const count = result.changes.filter((share) => share.changed).length
      if (!count) return
      if (operation === 'undo') {
        toast.success('Payment undone')
        return
      }
      toast.success(count === 1 ? 'Share marked paid' : `${count} shares marked paid`, {
        action: { label: 'Undo', onClick: () => undo(result.eventId) },
        duration: 6000,
      })
    },
    onError: (error) => toast.error(error.message),
  })

  function pay(shares: ShareTarget[], onSuccess?: () => void) {
    mutation.mutate({ operation: 'pay', body: JSON.stringify(shares) }, { onSuccess })
  }

  function undo(eventId: string) {
    mutation.mutate({ operation: 'undo', body: JSON.stringify({ eventId }) })
  }

  const undoSelection = useMutation({
    mutationFn: async (eventIds: string[]) => {
      let changed = false
      try {
        for (const eventId of new Set(eventIds)) {
          const response = await send('undo', JSON.stringify({ eventId }))
          changed = response.changes.some((share) => share.changed) || changed
        }
      } finally {
        await refresh()
      }
      return changed
    },
    onSuccess: (changed) => {
      if (changed) toast.success('Selected payments undone')
    },
    onError: (error) => toast.error(error.message),
  })

  function undoSelected(eventIds: string[], onSuccess: () => void) {
    undoSelection.mutate(eventIds, { onSuccess })
  }

  return { pay, undo, undoSelected, busy: mutation.isPending || undoSelection.isPending }
}
