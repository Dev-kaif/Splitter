import { useRef } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { usePayShare } from '../../hooks/useMutations'
import type { BillShare } from '../../lib/api/types'
import { formatINRPaise } from '../../lib/money'
import { useHousehold } from '../HouseholdContext'
import { Dialog } from './Dialog'

export function PaymentDialog({
  open,
  onClose,
  billId,
  share,
}: {
  open: boolean
  onClose: () => void
  billId: string
  share: BillShare | null
}) {
  const { homeId } = useHousehold()
  const paymentAttemptKey = useRef<string | null>(null)
  const mutation = usePayShare(homeId ?? '')
  const pay = async () => {
    if (!share) return
    paymentAttemptKey.current ??= crypto.randomUUID()
    try {
      await mutation.mutateAsync({ billId, shareId: share.id, key: paymentAttemptKey.current })
      toast.success('Payment recorded successfully.')
      paymentAttemptKey.current = null
      onClose()
    } catch (reason) {
      toast.error(
        reason instanceof Error ? reason.message : 'Payment could not be recorded. Try again.',
      )
    }
  }
  return (
    <Dialog
      open={open && share !== null}
      onClose={onClose}
      title="Confirm payment"
      description="This will mark this share as paid for the household."
    >
      <div className="payment-confirm">
        <span className="member-avatar large">
          {share?.memberName?.charAt(0).toUpperCase() ?? '?'}
        </span>
        <div>
          <span>Payment for</span>
          <b>{share?.memberName ?? 'Household member'}</b>
        </div>
        <strong>{share ? formatINRPaise(share.amountPaise) : ''}</strong>
      </div>
      <div className="dialog-actions">
        <Button
          variant="outline"
          type="button"
          className="button button-secondary h-auto"
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          variant="default"
          type="button"
          className="button button-primary h-auto"
          onClick={() => void pay()}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? 'Recording…' : 'Confirm payment'}
        </Button>
      </div>
    </Dialog>
  )
}
