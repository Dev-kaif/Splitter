import { Link, useNavigate } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { authClient } from '../../lib/auth/client'
import { AuthFrame } from '../public/AuthFrame'
import { PasswordInput } from '../public/PasswordInput'

export function LoginPage() {
  const navigate = useNavigate()
  const { refetch } = authClient.useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitting(true)

    try {
      const result = await authClient.signIn.email({
        email: email.trim(),
        password,
      })

      if (result.error) {
        toast.error(
          result.error.message || 'We couldn’t sign you in. Check your details and try again.',
        )
        return
      }

      toast.success('Signed in successfully.')
      await refetch()
      await navigate({ to: '/dashboard' })
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : 'Unable to reach the sign-in service.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthFrame
      mode="login"
      title={
        <>
          Good to have you
          <em>home.</em>
        </>
      }
      description="Pick up right where your household left off."
      footer={
        <>
          New to hearth? <Link to="/signup">Create an account</Link>
        </>
      }
    >
      <Card className="auth-card">
        <CardHeader>
          <CardTitle>Log in</CardTitle>
          <CardDescription>Use the email and password for your account.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="auth-form" onSubmit={submit}>
            <div className="auth-field">
              <Label htmlFor="login-email">Email address</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                disabled={isSubmitting}
              />
            </div>
            <div className="auth-field">
              <Label htmlFor="login-password">Password</Label>
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                placeholder="Your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                maxLength={128}
                required
                disabled={isSubmitting}
              />
            </div>
            <Button type="submit" className="auth-submit" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in…' : 'Log in'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </AuthFrame>
  )
}
