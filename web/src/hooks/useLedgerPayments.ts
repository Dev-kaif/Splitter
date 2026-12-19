import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { toast } from 'sonner'
import { ApiError, request } from '../lib/api/client'
import { householdKeys } from './useHouseholdQueries'

type ShareTarget = { billId: string; shareId: string }
type PaymentResponse = {
  eventId?: string
  changes: (ShareTarget & { paidAt: string | null; changed: boolean })[]
}

export function useLedgerPayments(homeId: string | undefined) {
  const client = useQueryClient()
  const attempts = useRef(new Map<string, string>())
  const refresh = () => client.invalidateQueries({ queryKey: householdKeys.bills(homeId ?? '') })

  type Operation = 'pay' | 'undo' | 'undo-batch'
  type Attempt = { operation: Operation; body: string; fingerprint: string; key: string }

  function makeAttempt(operation: Operation, payload: unknown): Attempt {
    const body = JSON.stringify(payload)
    const fingerprint = JSON.stringify([homeId, operation, body])
    const key = attempts.current.get(fingerprint) ?? crypto.randomUUID()
    attempts.current.set(fingerprint, key)
    return { operation, body, fingerprint, key }
  }

  function forget(attempt: Attempt) {
    if (attempts.current.get(attempt.fingerprint) === attempt.key) {
      attempts.current.delete(attempt.fingerprint)
    }
  }

  const mutation = useMutation({
    mutationFn: ({ operation, body, key }: Attempt) =>
      request<PaymentResponse>(`/shares/${operation}`, {
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body,
      }),
    retry: (failureCount, error) =>
      failureCount < 1 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    onSuccess: async (result, attempt) => {
      forget(attempt)
      const { operation } = attempt
      await refresh()
      const count = result.changes.filter((share) => share.changed).length
      if (!count) return
      if (operation !== 'pay') {
        toast.success(count === 1 ? 'Payment undone' : 'Selected payments undone')
        return
      }
      const { eventId } = result
      toast.success(count === 1 ? 'Share marked paid' : `${count} shares marked paid`, {
        action: eventId ? { label: 'Undo', onClick: () => undo(eventId) } : undefined,
        duration: 6000,
      })
    },
    onError: (error, attempt) => {
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
        forget(attempt)
        if (error.status === 409) void refresh()
      }
      toast.error(error.message)
    },
  })

  function pay(shares: ShareTarget[], onSuccess?: () => void) {
    mutation.mutate(makeAttempt('pay', shares), { onSuccess })
  }

  function undo(eventId: string) {
    mutation.mutate(makeAttempt('undo', { eventId }))
  }

  function undoSelected(eventIds: string[], onSuccess: () => void) {
    mutation.mutate(makeAttempt('undo-batch', { eventIds }), { onSuccess })
  }

  return { pay, undo, undoSelected, busy: mutation.isPending }
}
