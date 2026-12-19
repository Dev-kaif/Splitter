import { Link } from '@tanstack/react-router'
import { ArrowUpRight, IndianRupee, Plus, ReceiptText, Sprout, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useBalances, useBills } from '../../hooks/useHouseholdQueries'
import { formatINRPaise } from '../../lib/money'
import { EmptyState } from '../EmptyState'
import { useHousehold } from '../HouseholdContext'
import { BillListSkeleton, DashboardSkeleton, MemberListSkeleton } from '../LoadingStates'

function formatDate(value: string) {
  const date = new Date(value.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function DashboardPage() {
  const {
    activeMembers,
    home,
    homeId,
    homeError,
    homesError,
    isHomePending,
    isHomesPending,
    refreshHomes,
    refreshHome,
  } = useHousehold()
  const bills = useBills(homeId)
  const balances = useBalances(homeId)
  const totalOwed = balances.data?.reduce(
    (total, balance) => total + BigInt(balance.outstandingPaise),
    0n,
  )
  const loadingHousehold = isHomesPending || Boolean(homeId && isHomePending)
  const householdError = homesError ?? homeError

  if (loadingHousehold) {
    return <DashboardSkeleton />
  }

  if (householdError) {
    return (
      <div className="page-wrap">
        <section className="welcome-row">
          <div>
            <div className="eyebrow">
              <span className="eyebrow-line" /> YOUR HOME
            </div>
            <h1>Good things are shared.</h1>
            <p className="subheading">We couldn’t load your household.</p>
          </div>
        </section>
        <div className="error-block">
          <p>Household unavailable</p>
          <Button
            variant="outline"
            type="button"
            className="button button-secondary h-auto"
            onClick={() =>
              void Promise.all([refreshHomes(), homeId ? refreshHome() : Promise.resolve()])
            }
          >
            Try again
          </Button>
        </div>
      </div>
    )
  }

  if (!home) {
    return (
      <div className="page-wrap">
        <section className="welcome-row">
          <div>
            <div className="eyebrow">
              <span className="eyebrow-line" /> YOUR HOME
            </div>
            <h1>Good things are shared.</h1>
            <p className="subheading">A clearer view of what’s shared around the house.</p>
          </div>
          <Link to="/setup" className="button button-primary">
            <Plus size={17} /> Create household
          </Link>
        </section>
        <EmptyState
          icon={<Users size={20} />}
          title="Your household starts here"
          description="Create a household and add the people you share expenses with."
          action={
            <Link to="/setup" className="button button-secondary">
              Set up household <ArrowUpRight size={15} />
            </Link>
          }
        />
      </div>
    )
  }

  const recentBills = [...(bills.data ?? [])]
    .sort(
      (left, right) =>
        new Date(right.createdAt.replace(' ', 'T')).getTime() -
        new Date(left.createdAt.replace(' ', 'T')).getTime(),
    )
    .slice(0, 4)

  return (
    <div className="page-wrap">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> YOUR HOME
          </div>
          <h1>{home.name}</h1>
          <p className="subheading">A clearer view of what’s shared around the house.</p>
        </div>
        <Link to="/bills" className="button button-primary">
          <Plus size={17} /> {home.archivedAt ? 'View bills' : 'Add a bill'}
        </Link>
      </section>

      <section className="metric-grid">
        <article className="metric-card metric-highlight">
          <span className="metric-label">TOTAL OUTSTANDING</span>
          <div className="metric-main">
            <span className="metric-icon green">
              <IndianRupee size={18} />
            </span>
            <div className="metric-value">
              {balances.isPending ? (
                <Skeleton
                  className="h-8 w-28"
                  role="status"
                  aria-label="Loading total outstanding"
                  aria-busy="true"
                />
              ) : totalOwed === undefined ? (
                '—'
              ) : (
                formatINRPaise(totalOwed)
              )}
            </div>
          </div>
          <p>{balances.isError ? 'Could not load balances' : 'Across household members'}</p>
        </article>
        <article className="metric-card">
          <span className="metric-label">ACTIVE MEMBERS</span>
          <div className="metric-main">
            <span className="metric-icon">
              <Users size={18} />
            </span>
            <div className="metric-value">{activeMembers.length}</div>
          </div>
          <p>In this household</p>
        </article>
        <article className="metric-card">
          <span className="metric-label">BILLS TRACKED</span>
          <div className="metric-main">
            <span className="metric-icon">
              <ReceiptText size={18} />
            </span>
            <div className="metric-value">
              {bills.isPending ? (
                <Skeleton
                  className="h-8 w-16"
                  role="status"
                  aria-label="Loading bill count"
                  aria-busy="true"
                />
              ) : (
                (bills.data?.length ?? '—')
              )}
            </div>
          </div>
          <p>{bills.isError ? 'Could not load bills' : 'All time'}</p>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="content-card">
          <div className="card-header">
            <div>
              <h2>Recent bills</h2>
              <p>Keep an eye on shared household spending.</p>
            </div>
            <Link to="/bills" className="text-link">
              View all <ArrowUpRight size={15} />
            </Link>
          </div>
          {bills.isPending ? (
            <BillListSkeleton />
          ) : bills.isError ? (
            <div className="error-block">
              <p>Bills unavailable</p>
              <Button
                variant="outline"
                type="button"
                className="button button-secondary h-auto"
                onClick={() => void bills.refetch()}
              >
                Try again
              </Button>
            </div>
          ) : recentBills.length === 0 ? (
            <EmptyState
              icon={<Sprout size={21} />}
              title="No bills yet"
              description="Create a bill to start tracking shared expenses."
              action={
                <Link to="/bills" className="button button-secondary">
                  Create a bill
                </Link>
              }
            />
          ) : (
            <div className="recent-bill-list">
              {recentBills.map((bill) => (
                <div className="recent-bill-row" key={bill.id}>
                  <span className="bill-icon">
                    <ReceiptText size={17} />
                  </span>
                  <div>
                    <b>{bill.title}</b>
                    <small>{formatDate(bill.createdAt)}</small>
                  </div>
                  <strong>{formatINRPaise(bill.totalPaise)}</strong>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="content-card">
          <div className="card-header">
            <div>
              <h2>Member balances</h2>
              <p>See what everyone has outstanding.</p>
            </div>
            <Link to="/balances" className="text-link">
              Details <ArrowUpRight size={15} />
            </Link>
          </div>
          {balances.isPending ? (
            <MemberListSkeleton label="Loading member balances" />
          ) : balances.isError ? (
            <div className="error-block">
              <p>Balances unavailable</p>
              <Button
                variant="outline"
                type="button"
                className="button button-secondary h-auto"
                onClick={() => void balances.refetch()}
              >
                Try again
              </Button>
            </div>
          ) : balances.data.length === 0 ? (
            <EmptyState
              icon={<Users size={20} />}
              title="No members to show"
              description="Add household members to see their balances."
            />
          ) : (
            <div className="mini-balance-list">
              {balances.data.map((balance) => (
                <div className="balance-row" key={balance.memberId}>
                  <span className="member-avatar">{balance.name.charAt(0).toUpperCase()}</span>
                  <b>{balance.name}</b>
                  <strong className={balance.outstandingPaise ? 'amount-due' : 'amount-clear'}>
                    {formatINRPaise(balance.outstandingPaise)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
    </div>
  )
}
