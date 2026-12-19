import { Link } from '@tanstack/react-router'
import { IndianRupee, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useBalances } from '../../hooks/useHouseholdQueries'
import { formatINRPaise } from '../../lib/money'
import { EmptyState } from '../EmptyState'
import { useHousehold } from '../HouseholdContext'
import { BalancesSkeleton, MemberListSkeleton } from '../LoadingStates'

export function BalancesPage() {
  const {
    home,
    homeId,
    homeError,
    homesError,
    isHomePending,
    isHomesPending,
    refreshHome,
    refreshHomes,
  } = useHousehold()
  const balances = useBalances(homeId)
  const total = balances.data?.reduce((sum, balance) => sum + BigInt(balance.outstandingPaise), 0n)
  const loadingHousehold = isHomesPending || Boolean(homeId && isHomePending)
  const householdError = homesError ?? homeError

  if (loadingHousehold) {
    return <BalancesSkeleton />
  }

  if (householdError) {
    return (
      <div className="page-wrap">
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
    )
  }

  if (!home) {
    return (
      <div className="page-wrap">
        <EmptyState
          icon={<Users size={20} />}
          title="Start with a household"
          description="Set up your household to see each member’s outstanding balance."
          action={
            <Link to="/setup" className="button button-primary">
              Set up household
            </Link>
          }
        />
      </div>
    )
  }

  return (
    <div className="page-wrap">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> THE HOUSEHOLD LEDGER
          </div>
          <h1>Balances</h1>
          <p className="subheading">A simple, fair view of what’s still owed.</p>
        </div>
      </section>

      <div className="balance-summary">
        <span className="metric-icon green">
          <IndianRupee size={18} />
        </span>
        <div>
          <span className="metric-label">TOTAL OUTSTANDING</span>
          {balances.isPending ? (
            <Skeleton
              className="mt-2 h-7 w-32"
              role="status"
              aria-busy="true"
              aria-label="Loading total outstanding"
            />
          ) : (
            <b>{total === undefined ? '—' : formatINRPaise(total)}</b>
          )}
        </div>
        <small>Sum of unpaid member shares</small>
      </div>

      <section className="content-card balance-card">
        <div className="card-header">
          <div>
            <h2>Member balances</h2>
            <p>Every member stays listed, including those at zero.</p>
          </div>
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
            title="No members added"
            description="Add everyone who shares expenses in this home."
            action={
              <Link to="/setup" className="button button-secondary">
                Add members
              </Link>
            }
          />
        ) : (
          balances.data.map((balance) => (
            <div className="balance-row" key={balance.memberId}>
              <span className="member-avatar">{balance.name.charAt(0).toUpperCase()}</span>
              <b>{balance.name}</b>
              <strong className={balance.outstandingPaise ? 'amount-due' : 'amount-clear'}>
                {formatINRPaise(balance.outstandingPaise)}
              </strong>
            </div>
          ))
        )}
      </section>
    </div>
  )
}
