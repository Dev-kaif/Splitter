import { Link } from '@tanstack/react-router'
import { Check } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useBills } from '../../hooks/useHouseholdQueries'
import { useRowPresence, useRowReveal } from '../../hooks/useLedgerMotion'
import { useLedgerPayments } from '../../hooks/useLedgerPayments'
import { percentage } from '../../lib/ledger'
import { BillDialog } from '../dialogs/BillDialog'
import { useHousehold } from '../HouseholdContext'
import { Avatar, LoadError, MoneyText } from '../Ledger'
import { LedgerCheckmark } from '../LedgerCheckmark'
import { LoadMoreRows, useVisibleRows } from '../LoadMoreRows'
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

      <BillDialog key={homeId} open={addBillOpen} onClose={() => setAddBillOpen(false)} />
    </main>
  )
}

type WaitingEntry = {
  name: string
  amount: bigint
  shares: { billId: string; shareId: string }[]
}

type WaitingRows = [string, WaitingEntry][]
const keepWaitingExit = () => true

function WaitingOnCard({
  rows,
  busy,
  markPaid,
}: {
  rows: WaitingRows
  busy: boolean
  markPaid: (shares: WaitingEntry['shares']) => void
}) {
  const [hadWaiting, setHadWaiting] = useState(rows.length > 0)
  if (rows.length > 0 && !hadWaiting) setHadWaiting(true)

  const sortedRows = [...rows].sort(([idA, a], [idB, b]) =>
    a.amount === b.amount ? idA.localeCompare(idB) : a.amount > b.amount ? -1 : 1,
  )
  const waitingList = useRef<HTMLElement>(null)
  useRowReveal(waitingList)
  const visibleRows = useRowPresence(
    sortedRows.map(([id, entry]) => ({ id, entry })),
    keepWaitingExit,
  )

  return (
    <section className="ledger-card ledger-fill-card">
      <div className="ledger-heading">
        <h2>Waiting on</h2>
        {rows.length > 0 && <small>Sorted by amount</small>}
      </div>
      {visibleRows.length === 0 ? (
        <div className="ledger-waiting-empty">
          <span className="ledger-waiting-empty-icon" aria-hidden="true">
            <LedgerCheckmark size={26} draw={hadWaiting} />
          </span>
          <h3>All caught up</h3>
          <p>There are no outstanding payments.</p>
          <Button variant="outline" asChild>
            <Link to="/bills">View bills</Link>
          </Button>
        </div>
      ) : (
        <section
          ref={waitingList}
          className="ledger-scroll-list"
          aria-label="Members waiting for payment"
        >
          {visibleRows.map(({ id, entry, leaving }) => (
            <div
              className="ledger-row-collapse"
              data-leaving={leaving || undefined}
              inert={leaving}
              key={id}
            >
              <div className="ledger-row-clip">
                <div className="ledger-row ledger-waiting-row" data-reveal-row>
                  <Avatar id={id} name={entry.name} />
                  <div className="ledger-grow">
                    <strong>{entry.name}</strong>
                    <small>
                      Owes for {entry.shares.length} {entry.shares.length === 1 ? 'bill' : 'bills'}
                    </small>
                  </div>
                  <MoneyText value={entry.amount} />
                  <Button
                    className="button-primary ledger-mark-paid"
                    data-payment-action
                    aria-disabled={busy}
                    onClick={() => {
                      if (!busy) markPaid(entry.shares)
                    }}
                  >
                    Mark paid
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}
    </section>
  )
}

type Activity = {
  id: string
  date: string
  name: string
  avatarId: string
  text: string
  amount: number
  billTitle: string
  paymentEventId?: string
}

function RecentActivity({
  rows,
  busy,
  undo,
}: {
  rows: Activity[]
  busy: boolean
  undo: (eventId: string) => void
}) {
  const activityList = useRef<HTMLElement>(null)
  useRowReveal(activityList)
  const currentIds = new Set(rows.map(({ id }) => id))
  const activityRows = useVisibleRows(rows.length, 8, '')
  const latest = [...rows].sort((a, b) => b.date.localeCompare(a.date)).slice(0, activityRows.count)
  const visible = useRowPresence(
    latest.map((entry) => ({ id: entry.id, entry })),
    (entry) => Boolean(entry.paymentEventId && !currentIds.has(entry.id)),
  )

  return (
    <section className="ledger-card ledger-fill-card">
      <div className="ledger-heading">
        <h2>Recent activity</h2>
      </div>
      {!visible.length && (
        <p>
          No activity yet. <Link to="/bills">View bills</Link>
        </p>
      )}
      <section
        ref={activityList}
        className="ledger-scroll-list"
        aria-label="Recent activity entries"
      >
        {visible.map(({ entry, id, leaving }) => (
          <div
            className="ledger-row-collapse"
            data-leaving={leaving || undefined}
            inert={leaving}
            key={id}
          >
            <div className="ledger-row-clip">
              <div className="ledger-row ledger-activity-row" data-reveal-row>
                <Avatar id={entry.avatarId} name={entry.name} />
                <div className="ledger-grow">
                  <strong>
                    {entry.text} <MoneyText value={entry.amount} />
                  </strong>
                  <small>
                    {entry.billTitle} · {relativeTime(entry.date)}
                  </small>
                </div>
                {entry.paymentEventId && (
                  <Button
                    variant="outline"
                    data-payment-action
                    aria-disabled={busy}
                    onClick={() => {
                      if (!busy && entry.paymentEventId) undo(entry.paymentEventId)
                    }}
                  >
                    Undo
                  </Button>
                )}
              </div>
            </div>
          </div>
        ))}
        {activityRows.hasMore && (
          <LoadMoreRows label="Load more activity" onLoad={activityRows.loadMore} />
        )}
      </section>
    </section>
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

  const waiting = new Map<string, WaitingEntry>()
  const activity: Activity[] = []
  const memberNames = new Map(household.members.map(({ id, name }) => [id, name]))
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
      const name = memberNames.get(share.memberId) ?? share.memberName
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
      } else if (share.amountPaise > 0) {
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
        <WaitingOnCard
          key={household.homeId}
          rows={[...waiting]}
          busy={payment.busy}
          markPaid={payment.pay}
        />
        <RecentActivity
          key={household.homeId}
          rows={activity}
          busy={payment.busy}
          undo={payment.undo}
        />
      </div>
    </div>
  )
}
