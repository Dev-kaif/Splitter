import { Link } from '@tanstack/react-router'
import { Check } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useBills } from '../../hooks/useHouseholdQueries'
import { useLedgerPayments } from '../../hooks/useLedgerPayments'
import { BillDialog } from '../dialogs/BillDialog'
import { useHousehold } from '../HouseholdContext'
import { Avatar, LoadError, MoneyText, percentage } from '../Ledger'
import { DashboardSkeleton } from '../LoadingStates'

function relativeTime(date: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60000))
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} hr ago`
  return new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

function HomeOnboarding({
  homeId,
  homeName,
  activeMemberCount,
  archived,
}: {
  homeId: string
  homeName: string
  activeMemberCount: number
  archived: boolean
}) {
  const [addBillOpen, setAddBillOpen] = useState(false)
  const hasMembers = activeMemberCount > 0

  return (
    <main className="ledger-page ledger-onboarding-page">
      <header>
        <h1>Welcome to {homeName}</h1>
        <p>Three quick steps and you’re collecting.</p>
      </header>

      <section className="ledger-card ledger-onboarding-card">
        <div className="ledger-onboarding-illustration" aria-hidden="true">
          <span className="illustration-sun" />
          <div className="illustration-house">
            <i />
            <b />
            <em />
          </div>
        </div>
        <ol className="ledger-onboarding-steps" aria-label="Household setup steps">
          <li className="ledger-onboarding-step is-complete">
            <span className="ledger-onboarding-index">
              <Check size={17} aria-hidden="true" />
            </span>
            <span className="ledger-onboarding-copy">
              <strong>Create your household</strong>
              <small>“{homeName}” is ready</small>
            </span>
          </li>
          <li className={`ledger-onboarding-step ${hasMembers ? 'is-complete' : 'is-current'}`}>
            <span className="ledger-onboarding-index">
              {hasMembers ? <Check size={17} aria-hidden="true" /> : '2'}
            </span>
            <span className="ledger-onboarding-copy">
              <strong>Add the people you split with</strong>
              <small>Everyone gets an equal share of each bill</small>
            </span>
            {hasMembers ? (
              <Button variant="outline" asChild>
                <Link to="/people">Manage members</Link>
              </Button>
            ) : archived ? (
              <Button disabled>Add members</Button>
            ) : (
              <Button className="button-primary" asChild>
                <Link to="/people">Add members</Link>
              </Button>
            )}
          </li>
          <li className={`ledger-onboarding-step ${hasMembers ? 'is-current' : 'is-locked'}`}>
            <span className="ledger-onboarding-index">3</span>
            <span className="ledger-onboarding-copy">
              <strong>Add your first bill</strong>
              <small>
                {hasMembers
                  ? `Split among ${activeMemberCount} ${activeMemberCount === 1 ? 'member' : 'members'}`
                  : 'Unlocks once you have at least one member'}
              </small>
            </span>
            {hasMembers && !archived && (
              <Button className="button-primary" onClick={() => setAddBillOpen(true)}>
                Add first bill
              </Button>
            )}
          </li>
        </ol>
      </section>

      <section className="ledger-onboarding-preview" aria-labelledby="onboarding-preview-title">
        <h2 id="onboarding-preview-title">What you’ll see here</h2>
        <div className="ledger-onboarding-preview-grid">
          <article>
            <strong>Still to collect</strong>
            <small>Shows once your first bill is added</small>
          </article>
          <article>
            <strong>Waiting on</strong>
            <small>Who owes what, with one-tap Mark paid</small>
          </article>
          <article>
            <strong>Recent activity</strong>
            <small>Payments and bills, with Undo</small>
          </article>
        </div>
      </section>

      {addBillOpen && <BillDialog key={homeId} onClose={() => setAddBillOpen(false)} />}
    </main>
  )
}

export function DashboardPage() {
  const household = useHousehold()
  const bills = useBills(household.homeId)
  const payment = useLedgerPayments(household.homeId)
  if (household.isHomesPending || household.isHomePending) return <DashboardSkeleton />
  if (household.homesError || household.homeError)
    return (
      <div className="ledger-page">
        <LoadError
          retry={() => {
            void household.refreshHomes()
            void household.refreshHome()
          }}
        />
      </div>
    )
  if (!household.home)
    return (
      <div className="ledger-page ledger-card">
        <h1>Home</h1>
        <Link to="/people">Create a household</Link>
      </div>
    )
  if (bills.isPending) return <DashboardSkeleton />
  if (bills.isError)
    return (
      <div className="ledger-page">
        <LoadError retry={() => void bills.refetch()} />
      </div>
    )
  if (!bills.data.length)
    return (
      <HomeOnboarding
        homeId={household.homeId ?? ''}
        homeName={household.home.name}
        activeMemberCount={household.activeMembers.length}
        archived={Boolean(household.home.archivedAt)}
      />
    )

  const waiting = new Map<
    string,
    { name: string; amount: bigint; shares: { billId: string; shareId: string }[] }
  >()
  const activity: {
    id: string
    date: string
    name: string
    avatarId: string
    text: string
    amount: number
    billTitle: string
    paymentEventId?: string
  }[] = []
  let paid = 0n
  let pending = 0n
  for (const bill of bills.data) {
    activity.push({
      id: bill.id,
      date: bill.createdAt,
      name: 'Bill',
      avatarId: bill.id,
      text: `Bill “${bill.title}” added ·`,
      amount: bill.totalPaise,
      billTitle: `Split ${bill.shares.length} ways`,
    })
    for (const share of bill.shares) {
      const name =
        household.members.find((member) => member.id === share.memberId)?.name ?? share.memberName
      if (share.paidAt) {
        paid += BigInt(share.amountPaise)
        activity.push({
          id: share.id,
          date: share.paidAt,
          name,
          avatarId: share.memberId,
          text: `${name} paid`,
          amount: share.amountPaise,
          billTitle: `Bill “${bill.title}”`,
          paymentEventId: share.paymentEventId,
        })
      } else {
        pending += BigInt(share.amountPaise)
        const entry = waiting.get(share.memberId) ?? { name, amount: 0n, shares: [] }
        entry.amount += BigInt(share.amountPaise)
        entry.shares.push({ billId: bill.id, shareId: share.id })
        waiting.set(share.memberId, entry)
      }
    }
  }
  const percent = percentage(paid, paid + pending)
  return (
    <div className="ledger-page ledger-home-page">
      <section className="ledger-card ledger-hero" aria-label="Collection summary">
        <div className="ledger-ring" style={{ '--progress': `${percent}%` } as CSSProperties}>
          <b>
            {percent}%<span className="sr-only"> collected</span>
          </b>
        </div>
        <div className="ledger-hero-copy">
          <small>Still to collect</small>
          <MoneyText value={pending} />
          <small>
            of <MoneyText value={paid + pending} /> across {bills.data.length} bills
          </small>
        </div>
        <div className="ledger-tile is-paid">
          Collected
          <MoneyText value={paid} />
        </div>
        <div className="ledger-tile is-pending">
          Pending
          <b>
            {waiting.size} {waiting.size === 1 ? 'person' : 'people'}
          </b>
        </div>
      </section>
      <div className="ledger-grid ledger-home-grid">
        <section className="ledger-card ledger-fill-card">
          <div className="ledger-heading">
            <h2>Waiting on</h2>
            <small>Sorted by amount</small>
          </div>
          {!waiting.size && (
            <p>
              Everything is settled. <Link to="/bills">View bills</Link>
            </p>
          )}
          <section className="ledger-scroll-list" aria-label="Members waiting for payment">
            {[...waiting]
              .sort(([, a], [, b]) => (a.amount === b.amount ? 0 : a.amount > b.amount ? -1 : 1))
              .map(([id, entry]) => (
                <div className="ledger-row" key={id}>
                  <Avatar id={id} name={entry.name} />
                  <div className="ledger-grow">
                    <strong>{entry.name}</strong>
                    <small>
                      Owes for {entry.shares.length} {entry.shares.length === 1 ? 'bill' : 'bills'}
                    </small>
                  </div>
                  <MoneyText value={entry.amount} />
                  <Button
                    variant="outline"
                    disabled={payment.busy}
                    onClick={() => payment.pay(entry.shares)}
                  >
                    Mark paid
                  </Button>
                </div>
              ))}
          </section>
        </section>
        <section className="ledger-card ledger-fill-card">
          <div className="ledger-heading">
            <h2>Recent activity</h2>
          </div>
          {!activity.length && (
            <p>
              No activity yet. <Link to="/bills">View bills</Link>
            </p>
          )}
          <section className="ledger-scroll-list" aria-label="Recent activity entries">
            {activity
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 8)
              .map((event) => (
                <div className="ledger-row" key={event.id}>
                  <Avatar id={event.avatarId} name={event.name} />
                  <div className="ledger-grow">
                    <strong>
                      {event.text} <MoneyText value={event.amount} />
                    </strong>
                    <small>
                      {event.billTitle} · {relativeTime(event.date)}
                    </small>
                  </div>
                  {event.paymentEventId && (
                    <Button
                      variant="outline"
                      disabled={payment.busy}
                      onClick={() => {
                        if (event.paymentEventId) payment.undo(event.paymentEventId)
                      }}
                    >
                      Undo
                    </Button>
                  )}
                </div>
              ))}
          </section>
        </section>
      </div>
    </div>
  )
}
