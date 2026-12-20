import { createRootRoute, Navigate, Outlet, useRouterState } from '@tanstack/react-router'
import { useEffect } from 'react'
import { toast } from 'sonner'
import { AppShell } from '../components/AppShell'
import { HouseholdProvider } from '../components/HouseholdContext'
import { AppShellSkeleton } from '../components/LoadingStates'
import { authClient } from '../lib/auth/client'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const session = authClient.useSession()

  useEffect(() => {
    const root = document.documentElement
    const handlePointer = () => {
      root.dataset.inputMode = 'pointer'
    }
    const handleKeyboard = () => {
      root.dataset.inputMode = 'keyboard'
    }
    document.addEventListener('pointerdown', handlePointer, true)
    document.addEventListener('keydown', handleKeyboard, true)
    return () => {
      document.removeEventListener('pointerdown', handlePointer, true)
      document.removeEventListener('keydown', handleKeyboard, true)
      delete root.dataset.inputMode
    }
  }, [])

  useEffect(() => {
    if (session.error) {
      toast.error(session.error.message || 'Could not load your session. Please try again.', {
        id: 'session-error',
      })
    } else {
      toast.dismiss('session-error')
    }
  }, [session.error])

  const isPublicRoute = ['/', '/login', '/signup'].includes(pathname)

  if (isPublicRoute) {
    return <Outlet />
  }

  if (session.isPending) {
    return <AppShellSkeleton pathname={pathname} />
  }

  if (!session.data?.user) {
    return <Navigate to="/login" />
  }

  return (
    <HouseholdProvider>
      <AppShell />
    </HouseholdProvider>
  )
}
