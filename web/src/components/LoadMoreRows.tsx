import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'

export function useVisibleRows(total: number, pageSize: number, scope: string) {
  const [state, setState] = useState({ scope, count: pageSize })
  const count = state.scope === scope ? state.count : pageSize
  return {
    count,
    hasMore: count < total,
    loadMore: () => setState({ scope, count: count + pageSize }),
  }
}

export function LoadMoreRows({
  label,
  loading = false,
  failed = false,
  paused = false,
  onLoad,
}: {
  label: string
  loading?: boolean
  failed?: boolean
  paused?: boolean
  onLoad: () => void
}) {
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const element = button.current
    if (!element || loading || failed || paused || typeof IntersectionObserver === 'undefined')
      return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect()
        onLoad()
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [loading, failed, paused, onLoad])

  return (
    <div className="flex justify-center py-3">
      <Button
        ref={button}
        type="button"
        variant="outline"
        disabled={loading || paused}
        onClick={onLoad}
      >
        {loading ? 'Loading more…' : failed ? 'Retry loading more' : label}
      </Button>
    </div>
  )
}
