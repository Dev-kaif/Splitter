import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useCreateBill } from '../../hooks/useMutations'
import type { CreatedBill } from '../../lib/api/types'
import { parseRupeesToPaise } from '../../lib/money'
import { useHousehold } from '../HouseholdContext'
import { Dialog } from './Dialog'

export function BillDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (bill: CreatedBill) => void
}) {
  const { homeId } = useHousehold()
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const mutation = useCreateBill(homeId ?? '')
  const cleanTitle = title.trim()
  const totalPaise = parseRupeesToPaise(amount)
  const isTitleValid = cleanTitle.length > 0 && cleanTitle.length <= 100
  const canSubmit = isTitleValid && totalPaise !== null && Boolean(homeId) && !mutation.isPending

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (mutation.isPending) return

    if (!isTitleValid) {
      toast.error('Enter a bill title up to 100 characters.')
      return
    }
    if (totalPaise === null) {
      toast.error('Enter a positive amount with up to two decimal places.')
      return
    }
    if (!homeId) return

    try {
      const bill = await mutation.mutateAsync({ title: cleanTitle, totalPaise })
      toast.success('Bill created and split between household members.')
      onCreated(bill)
      setTitle('')
      setAmount('')
      onClose()
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : 'Could not create bill.')
    }
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add a bill"
      description="The total is split equally among your household members."
    >
      <form className="form-stack" onSubmit={submit}>
        <label>
          Bill title
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Electricity"
            maxLength={100}
          />
        </label>
        <label>
          Total amount
          <div className="money-input">
            <span>₹</span>
            <input
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              aria-label="Total amount in rupees"
            />
          </div>
          <small>Enter rupees and paise, for example 1250.50.</small>
        </label>
        <Button
          variant="default"
          type="submit"
          className="button button-primary full-width h-auto"
          disabled={!canSubmit}
        >
          {mutation.isPending ? 'Creating…' : 'Create bill'}
        </Button>
      </form>
    </Dialog>
  )
}
