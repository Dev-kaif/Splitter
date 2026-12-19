import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import type { BillRecord, HomeMember } from '../lib/api/types'
import { formatINRPaise } from '../lib/money'
import { Dialog } from './dialogs/Dialog'

export function Avatar({ id, name }: { id: string; name: string }) {
  let hash = 0
  for (const character of id) hash = (Math.imul(hash, 31) + (character.codePointAt(0) ?? 0)) >>> 0
  return (
    <span aria-hidden="true" className={`ledger-avatar avatar-${hash % 5}`}>
      {name.slice(0, 2).toUpperCase()}
    </span>
  )
}

export function MoneyText({ value }: { value: number | bigint }) {
  return <strong className="ledger-money">{formatINRPaise(value)}</strong>
}

export function StatusPill({ settled, children }: { settled: boolean; children: ReactNode }) {
  return <span className={`ledger-status ${settled ? 'is-paid' : 'is-pending'}`}>{children}</span>
}

export function Filters<T extends string>({
  values,
  value,
  onChange,
}: {
  values: readonly T[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="ledger-filters">
      {values.map((item) => (
        <Button
          key={item}
          type="button"
          variant="outline"
          aria-pressed={value === item}
          onClick={() => onChange(item)}
        >
          {item}
        </Button>
      ))}
    </div>
  )
}

export function Progress({ percent }: { percent: number }) {
  return (
    <progress
      className="ledger-progress"
      max={100}
      value={percent}
      aria-label="Percentage collected"
    />
  )
}

export function LoadError({ retry }: { retry: () => void }) {
  return (
    <div className="ledger-card" role="alert">
      <p>Could not load household data.</p>
      <Button type="button" onClick={retry}>
        Try again
      </Button>
    </div>
  )
}

export function memberTotals(memberId: string, bills: BillRecord[]) {
  let paid = 0n
  let pending = 0n
  for (const bill of bills) {
    for (const share of bill.shares) {
      if (share.memberId !== memberId) continue
      if (share.paidAt) paid += BigInt(share.amountPaise)
      else pending += BigInt(share.amountPaise)
    }
  }
  return { paid, pending }
}

export function percentage(paid: bigint, total: bigint) {
  return total > 0n ? Number((paid * 100n + total / 2n) / total) : 0
}

export function MemberLedger({
  member,
  bills,
  close,
}: {
  member: HomeMember
  bills: BillRecord[]
  close: () => void
}) {
  const totals = memberTotals(member.id, bills)
  return (
    <Dialog
      title={member.name}
      open
      onClose={close}
      className="ledger-sheet"
      description="Member ledger"
    >
      <p>
        Paid <MoneyText value={totals.paid} /> · Pending <MoneyText value={totals.pending} />
      </p>
      {bills.length === 0 && <p>No bill history yet.</p>}
      {bills.map((bill) => {
        const share = bill.shares.find((item) => item.memberId === member.id)
        const joinedLater = member.joinedAt && new Date(member.joinedAt) > new Date(bill.createdAt)
        return (
          <div className="ledger-row" key={bill.id}>
            <div className="ledger-grow">
              <strong>{bill.title}</strong>
              <small>{new Date(bill.createdAt).toLocaleDateString('en-IN')}</small>
              {!share && (
                <small>
                  {joinedLater
                    ? 'Added after this bill, not included'
                    : 'Not included in this bill'}
                </small>
              )}
            </div>
            {share && (
              <>
                <StatusPill settled={Boolean(share.paidAt)}>
                  {share.paidAt ? 'Paid' : 'Pending'}
                </StatusPill>
                <MoneyText value={share.amountPaise} />
              </>
            )}
          </div>
        )
      })}
    </Dialog>
  )
}
