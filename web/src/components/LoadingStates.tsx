import { Menu } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'

const rows = [0, 1, 2, 3, 4, 5]
const filters = ['All', 'Pending', 'Settled']

function LoadingNotice({ children }: { children: string }) {
  return (
    <span className="sr-only" role="status">
      {children}
    </span>
  )
}

export function SearchPlaceholder() {
  return (
    <div className="ledger-search" aria-hidden="true">
      <Skeleton className="size-4 shrink-0 rounded-full" />
      <Skeleton className="h-3 w-24" />
    </div>
  )
}

function FilterPlaceholders() {
  return (
    <div className="flex gap-2">
      {filters.map((label) => (
        <Skeleton className="h-8 w-14 rounded-full" key={label} />
      ))}
    </div>
  )
}

export function BillListSkeleton() {
  return (
    <>
      <LoadingNotice>Loading bills</LoadingNotice>
      <div aria-hidden="true">
        <div className="ledger-month">
          <Skeleton className="h-4 w-24" />
        </div>
        {rows.map((row) => (
          <div key={row} className="ledger-bill-row ledger-heading">
            <Skeleton className="ledger-avatar" />
            <div className="ledger-grow min-w-0 space-y-2">
              <Skeleton className={row % 2 ? 'h-4 w-28 max-w-full' : 'h-4 w-36 max-w-full'} />
              <Skeleton className="h-3 w-24 max-w-full" />
              <Skeleton className="h-1.5 w-28 max-w-full" />
            </div>
            <Skeleton className="ledger-status h-6 w-20 rounded-full" />
            <Skeleton className="ledger-money h-4 w-12" />
          </div>
        ))}
      </div>
    </>
  )
}

export function BillDetailSkeleton() {
  return (
    <aside
      className="ledger-card ledger-fill-card ledger-skeleton-card ledger-skeleton-detail"
      aria-hidden="true"
    >
      <header className="ledger-bill-summary space-y-2">
        <Skeleton className="h-6 w-48 max-w-full" />
        <Skeleton className="h-3 w-36 max-w-full" />
      </header>
      <div className="ledger-actions ledger-bill-actions">
        <Skeleton className="h-11 flex-1 rounded-xl" />
        <Skeleton className="h-11 w-20 rounded-xl" />
      </div>
      <div className="ledger-scroll-list">
        {rows.map((row) => (
          <div className="ledger-row ledger-share-row" key={row}>
            <Skeleton className="size-[18px] shrink-0" />
            <Skeleton className="ledger-avatar" />
            <div className="ledger-grow">
              <Skeleton className="h-4 w-20 max-w-full" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-4 w-12" />
          </div>
        ))}
      </div>
    </aside>
  )
}

function BillsSkeleton() {
  return (
    <div className="ledger-page ledger-grid ledger-bills-grid">
      <div className="ledger-bill-list ledger-skeleton-list">
        <div className="ledger-heading">
          <h1>Bills</h1>
          <div aria-hidden="true">
            <FilterPlaceholders />
          </div>
        </div>
        <SearchPlaceholder />
        <BillListSkeleton />
      </div>
      <BillDetailSkeleton />
    </div>
  )
}

export function PeopleSkeleton() {
  return (
    <>
      <LoadingNotice>Loading people</LoadingNotice>
      <div className="contents" aria-hidden="true">
        <header className="ledger-people-heading">
          <div className="space-y-1">
            <h1>People</h1>
            <Skeleton className="h-4 w-40" />
          </div>
          <FilterPlaceholders />
        </header>
        <div className="ledger-card ledger-member-form">
          <Skeleton className="h-11 rounded-xl" />
          <Skeleton className="h-11 w-28 rounded-xl max-[520px]:w-full" />
        </div>
        <SearchPlaceholder />
        <div className="ledger-people-layout">
          <div className="ledger-card ledger-member-table-card">
            <div className="ledger-member-table-scroll ledger-skeleton-list">
              <table className="ledger-member-table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Paid</th>
                    <th>Pending</th>
                    <th className="ledger-member-status">Status</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row}>
                      <td>
                        <div className="ledger-person-select">
                          <Skeleton className="ledger-avatar" />
                          <Skeleton className={row % 2 ? 'h-4 w-16 min-w-0' : 'h-4 w-24 min-w-0'} />
                        </div>
                      </td>
                      <td>
                        <Skeleton className="h-4 w-12 max-w-full" />
                      </td>
                      <td>
                        <Skeleton className="h-4 w-12 max-w-full" />
                      </td>
                      <td className="ledger-member-status">
                        <Skeleton className="h-5 w-16 rounded-full" />
                      </td>
                      <td className="ledger-person-actions">
                        <Skeleton className="mx-auto h-3 w-5" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <aside className="ledger-card ledger-member-detail ledger-skeleton-card ledger-skeleton-detail">
            <div className="ledger-member-detail-heading">
              <Skeleton className="ledger-avatar" />
              <div className="space-y-2">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
            <div className="ledger-member-stats">
              <Skeleton className="h-16 rounded-[14px]" />
              <Skeleton className="h-16 rounded-[14px]" />
            </div>
            <div className="ledger-member-history">
              {rows.slice(0, 4).map((row) => (
                <div className="ledger-member-history-row" key={row}>
                  <div className="ledger-grow space-y-2">
                    <Skeleton className="h-4 w-24 max-w-full" />
                    <Skeleton className="h-3 w-20 max-w-full" />
                  </div>
                  <Skeleton className="h-5 w-14 rounded-full" />
                  <Skeleton className="h-4 w-12" />
                </div>
              ))}
            </div>
            <div className="ledger-actions ledger-member-controls">
              <Skeleton className="h-11 flex-1 rounded-xl" />
              <Skeleton className="h-11 flex-1 rounded-xl" />
            </div>
          </aside>
        </div>
      </div>
    </>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="ledger-page ledger-home-page">
      <LoadingNotice>Loading dashboard</LoadingNotice>
      <div className="ledger-card ledger-hero" aria-hidden="true">
        <Skeleton className="ledger-ring ledger-ring-placeholder" />
        <div className="ledger-hero-copy space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-[clamp(26px,4vw,50px)] w-52 max-w-full" />
          <Skeleton className="h-4 w-36 max-w-full" />
        </div>
        {['Collected', 'Pending'].map((label) => (
          <div className="ledger-tile space-y-1" key={label}>
            <small>{label}</small>
            <Skeleton className="h-6 w-20" />
          </div>
        ))}
      </div>
      <div className="ledger-grid ledger-home-grid" aria-hidden="true">
        {(['Waiting on', 'Recent activity'] as const).map((title) => (
          <section className="ledger-card ledger-fill-card ledger-skeleton-card" key={title}>
            <div className="ledger-heading">
              <h2>{title}</h2>
            </div>
            <div className="ledger-scroll-list">
              {rows.slice(0, 4).map((row) => (
                <div
                  className={`ledger-row ${title === 'Waiting on' ? 'ledger-waiting-row' : 'ledger-activity-row'}`}
                  key={row}
                >
                  <Skeleton className="ledger-avatar" />
                  <div className="ledger-grow space-y-2">
                    <Skeleton className="h-4 w-28 max-w-full" />
                    <Skeleton className="h-3 w-20 max-w-full" />
                  </div>
                  {title === 'Waiting on' && <Skeleton className="ledger-money h-4 w-12" />}
                  <Skeleton className="ledger-skeleton-action h-10 w-20 rounded-xl" />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

export function HouseholdSwitcherSkeleton({ announce = true }: { announce?: boolean }) {
  return (
    <div className="min-w-0 flex-1">
      {announce && <LoadingNotice>Loading households</LoadingNotice>}
      <div aria-hidden="true" className="space-y-2">
        <Skeleton className="h-4 w-24 max-w-full" />
        <Skeleton className="h-3 w-16 max-w-full" />
      </div>
    </div>
  )
}

const pages = [
  { path: '/dashboard', title: 'Home' },
  { path: '/bills', title: 'Bills' },
  { path: '/people', title: 'People' },
] as const

export function AppShellSkeleton({ pathname }: { pathname: string }) {
  const page = pages.find(({ path }) => path === pathname) ?? pages[0]
  const brand = (
    <span className="brand">
      <span className="brand-mark">h</span>hearth
    </span>
  )

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-hidden="true">
        {brand}
        <div className="home-switcher">
          <Skeleton className="home-avatar" />
          <HouseholdSwitcherSkeleton announce={false} />
        </div>
        <Skeleton className="sidebar-add h-11 rounded-xl" />
        <div className="primary-nav">
          {pages.map(({ path, title }) => (
            <div key={path} className={`nav-link${path === page.path ? ' active' : ''}`}>
              <Skeleton className="size-[18px]" />
              {title}
            </div>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="nav-link">Create household</div>
          <div className="profile-chip">
            <Skeleton className="profile-avatar" />
            <HouseholdSwitcherSkeleton announce={false} />
          </div>
        </div>
      </aside>
      <div className="main-column">
        <div className="topbar" aria-hidden="true">
          <div className="mobile-header-brand">
            <span className="mobile-nav-trigger grid place-items-center">
              <Menu size={18} />
            </span>
            {brand}
          </div>
          <div className="topbar-title">{page.title}</div>
        </div>
        <main className="page-content">
          {page.path === '/bills' ? (
            <BillsSkeleton />
          ) : page.path === '/people' ? (
            <div className="ledger-page ledger-people-page">
              <PeopleSkeleton />
            </div>
          ) : (
            <DashboardSkeleton />
          )}
        </main>
      </div>
    </div>
  )
}
