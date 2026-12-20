import { Search, X } from 'lucide-react'
import { useId, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ledgerSearchLimit } from '../hooks/useLedgerSearch'

export function LedgerSearch({
  label,
  value,
  pending,
  query,
  resultCount,
  hasMore = false,
  update,
  setComposing,
}: {
  label: string
  value: string
  pending: boolean
  query: string
  resultCount: number
  hasMore?: boolean
  update: (value: string) => void
  setComposing: (composing: boolean) => void
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)

  function clear() {
    update('')
    input.current?.focus()
  }

  return (
    <search className="ledger-search" aria-label={label}>
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <Search size={17} aria-hidden="true" />
      <Input
        ref={input}
        id={id}
        type="search"
        autoComplete="off"
        maxLength={ledgerSearchLimit}
        placeholder={label}
        value={value}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={(event) => {
          update(event.currentTarget.value)
          setComposing(false)
        }}
        onChange={(event) => update(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && value && !event.nativeEvent.isComposing) {
            event.stopPropagation()
            clear()
          }
        }}
      />
      {value && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Clear ${label.toLowerCase()}`}
          onClick={clear}
        >
          <X aria-hidden="true" />
        </Button>
      )}
      <span role="status" className="sr-only">
        {pending
          ? 'Updating results'
          : query
            ? `${resultCount} ${resultCount === 1 ? 'result' : 'results'}${hasMore ? ' loaded' : ''}`
            : ''}
      </span>
    </search>
  )
}
