import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Brand } from './Brand'

const setupSteps = [
  { title: 'Name your household', description: 'Give your shared place a name.' },
  { title: 'Add your people', description: 'Everyone who shares expenses.' },
  { title: 'Split your first bill', description: 'Then tick people off as they pay.' },
]

function LoginPreview() {
  return (
    <div
      className="auth-ledger-preview"
      role="img"
      aria-label="Dashboard preview with ₹1,333.20 still to collect and three pending shares"
    >
      <small>Still to collect</small>
      <strong>₹1,333.20</strong>
      <ul>
        <li>
          <span>aa</span>
          <b>₹222.20</b>
        </li>
        <li>
          <span>sss</span>
          <b>₹222.20</b>
        </li>
        <li>
          <span>ss</span>
          <b>₹222.20</b>
        </li>
      </ul>
    </div>
  )
}

export function AuthFrame({
  mode,
  title,
  description,
  children,
  footer,
}: {
  mode: 'login' | 'signup'
  title: ReactNode
  description?: string
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <main className={`auth-page auth-page-${mode}`}>
      <aside className="auth-brand-panel">
        <Brand />
        <div className="auth-brand-content">
          <h1>{title}</h1>
          {mode === 'login' ? (
            <>
              {description && <p className="auth-brand-description">{description}</p>}
              <LoginPreview />
            </>
          ) : (
            <ol className="auth-setup-steps">
              {setupSteps.map((step, index) => (
                <li key={step.title}>
                  <span>{index + 1}</span>
                  <div>
                    <strong>{step.title}</strong>
                    <small>{step.description}</small>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
        <footer className="auth-legal">
          Your household details are only shared with your home.
        </footer>
      </aside>

      <section className="auth-form-panel">
        <header className="auth-header">
          <Link to="/" className="auth-home-link">
            Back to home
          </Link>
        </header>
        <div className="auth-stage">
          <div className="auth-panel-wrap">
            {children}
            <p className="auth-footer-note">{footer}</p>
          </div>
        </div>
      </section>
    </main>
  )
}
