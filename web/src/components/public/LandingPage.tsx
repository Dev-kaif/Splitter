import { Link } from '@tanstack/react-router'
import { IndianRupee, ReceiptText, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { authClient } from '../../lib/auth/client'
import { Brand } from './Brand'

const benefits = [
  {
    icon: Users,
    title: 'One home, together',
    description: 'Keep your people and every shared expense in one place.',
  },
  {
    icon: IndianRupee,
    title: 'A fair split, every time',
    description: 'Bills divide equally, with every last paisa accounted for.',
  },
  {
    icon: ReceiptText,
    title: 'Clear from bill to paid',
    description: 'See each person’s share and tick them off as they pay.',
  },
]

const steps = [
  {
    title: 'Name your household',
    description: 'Give your shared place a name.',
  },
  {
    title: 'Add your people',
    description: 'Everyone who shares expenses.',
  },
  {
    title: 'Take care of bills',
    description: 'Split a bill, then mark shares paid.',
  },
]

const previewMembers = [
  { initials: 'AA', name: 'aa', color: 'violet' },
  { initials: 'SS', name: 'sss', color: 'blue' },
  { initials: 'SS', name: 'ss', color: 'rose' },
]

function LedgerPreview() {
  return (
    <div
      className="landing-ledger-preview"
      role="img"
      aria-label="Household dashboard preview: 43 percent collected, with three pending shares of ₹222.20 each"
    >
      <div className="landing-preview-summary">
        <div className="landing-progress-ring">
          <span>43%</span>
        </div>
        <div className="landing-preview-total">
          <small>Still to collect</small>
          <strong>₹1,333.20</strong>
        </div>
      </div>
      <div className="landing-preview-list-heading">
        <strong>Waiting on</strong>
      </div>
      <ul className="landing-preview-members">
        {previewMembers.map((member) => (
          <li key={member.name}>
            <span className={`landing-preview-avatar is-${member.color}`} aria-hidden="true">
              {member.initials}
            </span>
            <strong>{member.name}</strong>
            <span className="landing-preview-amount">₹222.20</span>
            <span className="landing-preview-paid">Mark paid</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function LandingPage() {
  const session = authClient.useSession()
  const isLoggedIn = Boolean(session.data?.user)

  return (
    <main className="marketing-page">
      <header className="marketing-header">
        <Brand />
        <nav className="marketing-nav" aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#why-hearth">Why hearth</a>
        </nav>
        <div className="marketing-actions">
          {isLoggedIn ? (
            <Button asChild size="sm">
              <Link to="/dashboard">Continue to dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/login">Log in</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/signup">Get started</Link>
              </Button>
            </>
          )}
        </div>
      </header>

      <section className="marketing-hero">
        <div className="hero-copy">
          <h1>
            Home is better
            <br />
            when it <em>adds up.</em>
          </h1>
          <p>
            Split household bills equally, see who’s still to pay, and tick people off as they do.
            No spreadsheets, no awkward reminders.
          </p>
          <div className="hero-actions">
            <Button asChild size="lg">
              <Link to={isLoggedIn ? '/dashboard' : '/signup'}>
                {isLoggedIn ? 'Continue to dashboard' : 'Create your home'}
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#how-it-works">See how it works</a>
            </Button>
          </div>
        </div>
        <LedgerPreview />
      </section>

      <section className="marketing-benefits" id="why-hearth">
        <h2>Less keeping score. More feeling at home.</h2>
        <div className="benefit-grid">
          {benefits.map(({ icon: Icon, title, description }, index) => (
            <Card className="benefit-card" key={title}>
              <CardHeader>
                <span className={`benefit-icon benefit-icon-${index + 1}`}>
                  <Icon size={19} aria-hidden="true" />
                </span>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="how-section" id="how-it-works">
        <h2>
          Three small steps.
          <em>A smoother home.</em>
        </h2>
        <ol className="landing-steps">
          {steps.map((step, index) => (
            <li key={step.title}>
              <span className="landing-step-number">{index + 1}</span>
              <strong>{step.title}</strong>
              <p>{step.description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-cta">
        <h2>
          {isLoggedIn ? 'Ready to pick up where you left off?' : 'Ready to make room for everyone?'}
        </h2>
        <p>
          {isLoggedIn
            ? 'Your household is ready when you are.'
            : 'Create your account, then set up the home you share.'}
        </p>
        <Button asChild size="lg" variant="outline">
          <Link to={isLoggedIn ? '/dashboard' : '/signup'}>
            {isLoggedIn ? 'Continue to dashboard' : 'Create your home'}
          </Link>
        </Button>
      </section>

      <footer className="marketing-footer">
        <Brand />
        <span>Made for the place you share.</span>
        {isLoggedIn ? (
          <p>
            <Link to="/dashboard">Continue to your household</Link>
          </p>
        ) : (
          <p>
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        )}
      </footer>
    </main>
  )
}
