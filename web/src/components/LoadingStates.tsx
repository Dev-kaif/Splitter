import { Skeleton } from '@/components/ui/skeleton'

const placeholderRows = ['first', 'second', 'third']

export function MemberListSkeleton({ label = 'Loading members' }: { label?: string }) {
  return (
    <div role="status" aria-label={label} aria-busy="true">
      <div aria-hidden="true" className="space-y-4 py-4">
        {placeholderRows.map((row) => (
          <div key={row} className="flex items-center gap-3">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function BillListSkeleton() {
  return (
    <div role="status" aria-label="Loading bills" aria-busy="true">
      <div aria-hidden="true" className="space-y-4 py-4">
        {placeholderRows.map((row) => (
          <div key={row} className="space-y-4 rounded-xl border border-border p-4">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  )
}

function PageHeadingSkeleton() {
  return (
    <div className="mb-6 space-y-3" aria-hidden="true">
      <Skeleton className="h-3 w-28" />
      <Skeleton className="h-9 w-56 max-w-full" />
      <Skeleton className="h-4 w-80 max-w-full" />
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="page-wrap" role="status" aria-label="Loading dashboard" aria-busy="true">
      <PageHeadingSkeleton />
      <div aria-hidden="true">
        <div className="metric-grid">
          {placeholderRows.map((card) => (
            <div key={card} className="metric-card space-y-4">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-8 w-32" />
              <Skeleton className="h-3 w-36" />
            </div>
          ))}
        </div>
        <div className="dashboard-grid">
          <div className="content-card">
            <Skeleton className="h-5 w-36" />
            <BillListSkeleton />
          </div>
          <div className="content-card">
            <Skeleton className="h-5 w-36" />
            <MemberListSkeleton />
          </div>
        </div>
      </div>
    </div>
  )
}

export function BalancesSkeleton() {
  return (
    <div className="page-wrap" role="status" aria-label="Loading balances" aria-busy="true">
      <PageHeadingSkeleton />
      <div aria-hidden="true">
        <div className="balance-summary">
          <Skeleton className="size-10 rounded-lg" />
          <Skeleton className="h-7 w-40" />
        </div>
        <div className="content-card">
          <Skeleton className="h-5 w-40" />
          <MemberListSkeleton />
        </div>
      </div>
    </div>
  )
}

export function HouseholdSwitcherSkeleton() {
  return (
    <div role="status" aria-label="Loading households" aria-busy="true" className="flex-1">
      <div aria-hidden="true" className="space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
  )
}

export function AppShellSkeleton() {
  return (
    <div className="app-shell" role="status" aria-label="Opening your household" aria-busy="true">
      <div aria-hidden="true">
        <aside className="sidebar">
          <Skeleton className="mb-10 h-8 w-28" />
          <Skeleton className="mb-8 h-12 w-full" />
          <div className="space-y-4">
            {['overview', 'bills', 'balances', 'household'].map((item) => (
              <Skeleton key={item} className="h-10 w-full" />
            ))}
          </div>
        </aside>
        <div className="main-column">
          <div className="topbar">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="size-8 rounded-full" />
          </div>
          <main className="page-content">
            <DashboardSkeleton />
          </main>
        </div>
      </div>
    </div>
  )
}
