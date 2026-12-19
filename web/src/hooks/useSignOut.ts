import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'
import { authClient } from '../lib/auth/client'

export function useSignOut() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [isSigningOut, setIsSigningOut] = useState(false)

  const signOut = async () => {
    if (isSigningOut) return

    setIsSigningOut(true)

    try {
      const result = await authClient.signOut()

      if (result.error) {
        toast.error(result.error.message || 'Could not sign out.')
        return
      }

      queryClient.clear()
      toast.success('Signed out successfully.')
      await navigate({ to: '/' })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not sign out.')
    } finally {
      setIsSigningOut(false)
    }
  }

  return { signOut, isSigningOut }
}
