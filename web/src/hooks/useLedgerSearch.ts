import { useEffect, useState } from 'react'

export const ledgerSearchLimit = 100
const searchDelay = 320

function normalizeSearch(value: string) {
  return value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')
}

export function matchesLedgerSearch(value: string, query: string) {
  return !query || normalizeSearch(value).includes(query)
}

export function useLedgerSearch() {
  const [value, setValue] = useState('')
  const [composing, setComposing] = useState(false)
  const [committed, setCommitted] = useState('')
  const normalized = normalizeSearch(value)

  useEffect(() => {
    if (!normalized || composing) return
    const timer = window.setTimeout(() => setCommitted(normalized), searchDelay)
    return () => window.clearTimeout(timer)
  }, [normalized, composing])

  function update(next: string) {
    setValue(next.slice(0, ledgerSearchLimit))
    if (!next.trim()) setCommitted('')
  }

  return {
    value,
    query: normalized ? committed : '',
    update,
    setComposing,
    pending: !!normalized && committed !== normalized,
  }
}
