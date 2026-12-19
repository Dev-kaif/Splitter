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

export function SignupPage() {
  const navigate = useNavigate()
  const { refetch } = authClient.useSession()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (password !== confirmPassword) {
      toast.error('Those passwords don’t match yet.')
      return
    }

    setIsSubmitting(true)
    try {
      const result = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      })

      if (result.error) {
        toast.error(result.error.message || 'We couldn’t create your account. Please try again.')
        return
      }

      toast.success('Account created. Welcome to hearth!')
      await refetch()
      await navigate({ to: '/people' })
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : 'Unable to reach the sign-up service.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthFrame
      mode="signup"
      title={
        <>
          Let’s make
          <br />
          sharing <em>simpler.</em>
        </>
      }
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <Card className="auth-card">
        <CardHeader>
          <CardTitle>Create your account</CardTitle>
          <CardDescription>It only takes a moment to get started.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="auth-form" onSubmit={submit}>
            <div className="auth-field">
              <Label htmlFor="signup-name">Your name</Label>
              <Input
                id="signup-name"
                autoComplete="name"
                placeholder="How should we address you?"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={100}
                required
                disabled={isSubmitting}
              />
            </div>
            <div className="auth-field">
              <Label htmlFor="signup-email">Email address</Label>
              <Input
                id="signup-email"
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
              <Label htmlFor="signup-password">Password</Label>
              <PasswordInput
                id="signup-password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                maxLength={128}
                required
                disabled={isSubmitting}
              />
            </div>
            <div className="auth-field">
              <Label htmlFor="signup-confirm-password">Confirm password</Label>
              <PasswordInput
                id="signup-confirm-password"
                autoComplete="new-password"
                placeholder="Enter your password again"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={8}
                maxLength={128}
                required
                disabled={isSubmitting}
              />
            </div>
            <Button type="submit" className="auth-submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating account…' : 'Create account'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </AuthFrame>
  )
}
