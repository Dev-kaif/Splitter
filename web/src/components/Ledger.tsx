import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { formatINRPaise } from '../lib/money'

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
