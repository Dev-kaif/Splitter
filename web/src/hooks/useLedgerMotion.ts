import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'

const easeOut = 'cubic-bezier(0.23, 1, 0.32, 1)'
const rowExitTime = 190

function motionAllowed() {
  return (
    document.documentElement.dataset.inputMode !== 'keyboard' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function useRowReveal(scope: RefObject<HTMLElement | null>, loading = false) {
  const seen = useRef(new WeakSet<Element>())
  const initialSample = useRef<{ scope: HTMLElement; rows: WeakSet<Element> } | null>(null)

  useEffect(() => {
    const container = scope.current
    if (loading || !container) {
      initialSample.current = null
      return
    }

    const rows = container.querySelectorAll<HTMLElement>('[data-reveal-row]')
    if (!rows.length || typeof IntersectionObserver === 'undefined') return

    if (initialSample.current?.scope !== container) {
      initialSample.current = { scope: container, rows: new WeakSet(rows) }
    }
    const initialRows = initialSample.current.rows
    const observer = new IntersectionObserver((entries) => {
      let index = 0
      for (const { isIntersecting, target } of entries) {
        // Initial rows that are already on screen appear fully rendered.
        // Initial rows below the fold can still animate on their next intersection.
        const firstSample = initialRows.delete(target)
        if (!isIntersecting) continue
        observer.unobserve(target)
        seen.current.add(target)
        if (firstSample || !motionAllowed() || target.matches(':focus-within')) continue

        target.animate(
          [
            { opacity: 0.76, transform: 'translateY(3px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 145, delay: Math.min(index++, 3) * 24, easing: easeOut, fill: 'backwards' },
        )
      }
    })

    for (const row of rows) {
      if (!seen.current.has(row)) observer.observe(row)
    }
    return () => observer.disconnect()
  })
}

type KeyedRow<T> = { id: string; entry: T }

export function useRowPresence<T>(rows: KeyedRow<T>[], keepLeaving: (entry: T) => boolean) {
  const previous = useRef(rows)
  const [departures, setDepartures] = useState<(KeyedRow<T> & { index: number })[]>([])
  const timers = useRef(new Map<string, number>())

  useLayoutEffect(() => {
    const live = new Set(rows.map(({ id }) => id))
    const removed = previous.current.flatMap((row, index) =>
      !live.has(row.id) && keepLeaving(row.entry) ? [{ ...row, index }] : [],
    )
    previous.current = rows
    const pending = timers.current
    let restored = false
    for (const [id, timer] of pending) {
      if (!live.has(id)) continue
      window.clearTimeout(timer)
      pending.delete(id)
      restored = true
    }
    if (!removed.length || !motionAllowed()) {
      if (restored) setDepartures((current) => current.filter(({ id }) => !live.has(id)))
      return
    }

    setDepartures((current) => [...current.filter(({ id }) => pending.has(id)), ...removed])
    for (const { id } of removed) {
      window.clearTimeout(pending.get(id))
      pending.set(
        id,
        window.setTimeout(() => {
          pending.delete(id)
          setDepartures((current) => current.filter((row) => row.id !== id))
        }, rowExitTime),
      )
    }
  }, [rows, keepLeaving])

  useEffect(() => {
    const pending = timers.current
    return () => {
      for (const timer of pending.values()) window.clearTimeout(timer)
      pending.clear()
    }
  }, [])

  const live = new Set(rows.map(({ id }) => id))
  const visible = rows.map((row) => ({ ...row, leaving: false }))
  for (const { index, ...row } of departures) {
    if (!live.has(row.id)) visible.splice(index, 0, { ...row, leaving: true })
  }
  return visible
}
