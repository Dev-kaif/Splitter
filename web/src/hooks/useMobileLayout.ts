import { useSyncExternalStore } from 'react'

const breakpoint = '(max-width: 900px)'

function subscribe(onChange: () => void) {
  const media = window.matchMedia(breakpoint)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

export function useMobileLayout() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(breakpoint).matches,
    () => false,
  )
}
