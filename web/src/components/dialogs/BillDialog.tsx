import { Search } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useCreateBill } from '../../hooks/useMutations'
import { formatINRPaise, parseRupeesToPaise } from '../../lib/money'
import { hasInvalidNameStart } from '../../lib/name-validation'
import { useHousehold } from '../HouseholdContext'
import { Avatar } from '../Ledger'
import { Dialog } from './Dialog'

type SplitMode = 'everyone' | 'choose'

export function BillDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog title="Add a bill" open={open} onClose={onClose} className="ledger-add">
      <BillForm onClose={onClose} />
    </Dialog>
  )
}

function BillForm({ onClose }: { onClose: () => void }) {
  const { homeId, activeMembers } = useHousehold()
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [excluded, setExcluded] = useState<string[]>([])
  const [mode, setMode] = useState<SplitMode>('everyone')
  const [search, setSearch] = useState('')
  const submission = useRef<{ fingerprint: string; key: string } | null>(null)
  const mutation = useCreateBill(homeId ?? '')
  const selected = activeMembers.filter((member) => !excluded.includes(member.id))
  const filteredMembers = activeMembers.filter((member) =>
    member.name.toLowerCase().includes(search.trim().toLowerCase()),
  )
  const total = parseRupeesToPaise(amount)
  const count = selected.length
  const base = total !== null && count > 0 ? Math.floor(total / count) : 0
  const remainder = total !== null && count > 0 ? total % count : 0
  const selectedShares = new Map(
    selected.map((member, index) => [member.id, base + (index < remainder ? 1 : 0)]),
  )
  const invalidTitleStart = hasInvalidNameStart(title)
  const valid = Boolean(
    homeId &&
    title.trim() &&
    title.trim().length <= 100 &&
    !invalidTitleStart &&
    count > 0 &&
    total !== null &&
    total > 0,
  )

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!valid || total === null || mutation.isPending) return
    const input = {
      title: title.trim(),
      totalPaise: total,
      memberIds: selected.map((member) => member.id),
    }
    const fingerprint = JSON.stringify([homeId, input])
    if (submission.current?.fingerprint !== fingerprint) {
      submission.current = { fingerprint, key: crypto.randomUUID() }
    }

    try {
      await mutation.mutateAsync({ input, key: submission.current.key })
      toast.success('Bill created')
      onClose()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not create bill')
    }
  }

  function includeAll() {
    setExcluded([])
  }

  function clearSelection() {
    setExcluded(activeMembers.map((member) => member.id))
  }

  function toggleMember(memberId: string) {
    setExcluded((previous) =>
      previous.includes(memberId)
        ? previous.filter((id) => id !== memberId)
        : [...previous, memberId],
    )
  }

  return (
    <form className="form-stack bill-create-form" onSubmit={submit}>
      <label htmlFor="bill-amount">Total amount</label>
      <div className="amount-entry">
        <span aria-hidden="true">₹</span>
        <input
          id="bill-amount"
          inputMode="decimal"
          placeholder="0.00"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
      </div>
      <label htmlFor="bill-title">What’s it for?</label>
      <input
        id="bill-title"
        placeholder="Electricity"
        value={title}
        maxLength={100}
        aria-invalid={invalidTitleStart || undefined}
        aria-describedby={invalidTitleStart ? 'bill-title-error' : undefined}
        onChange={(event) => setTitle(event.target.value)}
      />
      {invalidTitleStart && (
        <small id="bill-title-error" className="ledger-rename-error" role="alert">
          Bill titles must start with a letter.
        </small>
      )}

      <div className="bill-split-label">
        <strong>Split between</strong>
      </div>
      <fieldset className="bill-split-choice">
        <legend className="sr-only">Choose who shares this bill</legend>
        <div className="bill-split-tabs">
          <Button
            type="button"
            variant="ghost"
            aria-pressed={mode === 'everyone'}
            onClick={() => {
              includeAll()
              setMode('everyone')
            }}
          >
            Everyone
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-pressed={mode === 'choose'}
            onClick={() => setMode('choose')}
          >
            Choose people
          </Button>
        </div>
      </fieldset>

      {mode === 'everyone' ? (
        <div className="bill-everyone-summary">
          <div className="bill-everyone-avatars" aria-hidden="true">
            {activeMembers.slice(0, 7).map((member) => (
              <Avatar key={member.id} id={member.id} name={member.name} />
            ))}
            {activeMembers.length > 7 && (
              <span className="bill-everyone-avatar-overflow">+{activeMembers.length - 7}</span>
            )}
          </div>
          <div>
            <strong>All {activeMembers.length} members</strong>
            <small>Everyone is included</small>
          </div>
        </div>
      ) : (
        <div className="bill-people-picker">
          <div className="bill-people-tools">
            <label className="bill-member-search">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Search members</span>
              <input
                type="search"
                value={search}
                placeholder="Search members"
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <Button type="button" variant="ghost" onClick={includeAll}>
              Select all
            </Button>
            <Button type="button" variant="ghost" onClick={clearSelection}>
              Clear
            </Button>
          </div>
          <div className="bill-selection-count" aria-live="polite">
            <strong>
              {count} of {activeMembers.length} selected
            </strong>
            <span>{activeMembers.length - count} not included</span>
          </div>
          <section className="bill-member-list" aria-label="Household members">
            {filteredMembers.length > 0 ? (
              filteredMembers.map((member) => {
                const included = selectedShares.has(member.id)
                const share = selectedShares.get(member.id)

                return (
                  <label
                    className={`bill-member-option${included ? ' is-included' : ''}`}
                    key={member.id}
                  >
                    <input
                      className="bill-member-checkbox"
                      type="checkbox"
                      checked={included}
                      onChange={() => toggleMember(member.id)}
                      aria-label={`Include ${member.name}`}
                    />
                    <Avatar id={member.id} name={member.name} />
                    <span className="bill-member-option-name">{member.name}</span>
                    <strong className="bill-member-option-share">
                      {share === undefined || total === null ? '—' : formatINRPaise(share)}
                    </strong>
                  </label>
                )
              })
            ) : (
              <p className="bill-member-search-empty">No members match “{search}”.</p>
            )}
          </section>
        </div>
      )}

      {total !== null && count > 0 && (
        <div className="ledger-preview bill-split-preview" aria-live="polite">
          <span>
            {formatINRPaise(total)} ÷ {count}
          </span>
          {remainder > 0 ? (
            <strong className="bill-remainder-note">
              {formatINRPaise(base + 1)} for {remainder}, {formatINRPaise(base)} for{' '}
              {count - remainder}
            </strong>
          ) : (
            <strong>= {formatINRPaise(base)} each</strong>
          )}
        </div>
      )}
      <Button type="submit" className="button-primary" disabled={!valid || mutation.isPending}>
        {mutation.isPending ? 'Creating…' : 'Create bill'}
      </Button>
    </form>
  )
}
