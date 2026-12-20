import { Link, Navigate, Outlet, useRouterState } from '@tanstack/react-router'
import { Check, ChevronDown, House, LogOut, Menu, Plus, ReceiptText, Users } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useMobileLayout } from '../hooks/useMobileLayout'
import { useSignOut } from '../hooks/useSignOut'
import { authClient } from '../lib/auth/client'
import { BillDialog } from './dialogs/BillDialog'
import { HomeDialog } from './dialogs/HomeDialog'
import { useHousehold } from './HouseholdContext'
import { HouseholdSwitcherSkeleton } from './LoadingStates'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from './ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'

const nav = [
  { to: '/dashboard', label: 'Home', icon: House },
  { to: '/bills', label: 'Bills', icon: ReceiptText },
  { to: '/people', label: 'People', icon: Users },
] as const

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const mobile = useMobileLayout()
  const [billOpen, setBillOpen] = useState(false)
  const [homeOpen, setHomeOpen] = useState(false)
  const [suppressSwitcherFocusRing, setSuppressSwitcherFocusRing] = useState(false)
  const pointerSelectingHome = useRef(false)

  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  const session = authClient.useSession()
  const { signOut, isSigningOut } = useSignOut()
  const { home, homes, homeId, selectHome, isHomesPending, isHomePending, activeMembers } =
    useHousehold()
  const user = session.data?.user
  const name = user?.name || user?.email || 'Your account'
  const hasNoHouseholds = !isHomesPending && homes?.length === 0
  const needsMembers = Boolean(home) && !isHomePending && activeMembers.length === 0

  if (hasNoHouseholds && pathname !== '/people') {
    return <Navigate to="/people" replace />
  }

  if (hasNoHouseholds) {
    return (
      <div className="app-shell app-shell-no-household">
        <header className="no-household-header">
          <Link to="/people" className="brand">
            <span className="brand-mark">h</span>
            <span>hearth</span>
          </Link>
          <div className="no-household-user">
            <span className="no-household-avatar" aria-hidden="true">
              {name.charAt(0).toUpperCase()}
            </span>
            <span className="no-household-user-name">{name}</span>
            <Button
              type="button"
              variant="outline"
              onClick={() => void signOut()}
              disabled={isSigningOut}
            >
              Sign out
            </Button>
          </div>
        </header>
        <main className="no-household-main">
          <Outlet />
        </main>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/dashboard" className="brand">
          <span className="brand-mark">h</span>
          <span>
            hearth<span className="brand-dot">.</span>
          </span>
        </Link>
        <div className="home-switcher">
          <span className="home-avatar">{home?.name.charAt(0).toUpperCase() ?? 'H'}</span>
          {isHomesPending || isHomePending ? (
            <HouseholdSwitcherSkeleton />
          ) : homes?.length ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  type="button"
                  className={`home-switcher-trigger h-auto justify-start${suppressSwitcherFocusRing ? ' pointer-reselected' : ''}`}
                  aria-label={`Change household. Current household: ${home?.name ?? 'loading'}`}
                  disabled={isHomesPending}
                  onPointerDown={() => {
                    pointerSelectingHome.current = false
                    setSuppressSwitcherFocusRing(false)
                  }}
                  onKeyDown={() => {
                    pointerSelectingHome.current = false
                    setSuppressSwitcherFocusRing(false)
                  }}
                  onBlur={() => setSuppressSwitcherFocusRing(false)}
                >
                  <span className="home-switcher-copy">
                    <b>{home?.name ?? 'Choose household'}</b>
                    <small>{activeMembers.length} members</small>
                  </span>
                  <ChevronDown size={16} aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="home-menu-content"
                align="start"
                sideOffset={8}
                aria-label="Households"
              >
                <DropdownMenuLabel className="home-menu-label">SWITCH HOUSEHOLD</DropdownMenuLabel>
                <DropdownMenuSeparator className="home-menu-separator" />
                {homes.map((item) => {
                  const isSelected = item.id === homeId

                  return (
                    <DropdownMenuItem
                      key={item.id}
                      className="home-menu-item"
                      onPointerDown={() => {
                        pointerSelectingHome.current = true
                      }}
                      onSelect={() => {
                        if (isSelected) {
                          setSuppressSwitcherFocusRing(pointerSelectingHome.current)
                        } else {
                          setSuppressSwitcherFocusRing(false)
                          selectHome(item.id)
                        }
                        pointerSelectingHome.current = false
                      }}
                      aria-current={isSelected ? 'true' : undefined}
                    >
                      <span className="home-menu-avatar" aria-hidden="true">
                        {item.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="home-menu-item-copy">
                        <b>{item.name}</b>
                        {isSelected && <small>Current household</small>}
                      </span>
                      {isSelected && <Check size={16} aria-hidden="true" />}
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link to="/people" className="home-select-wrap">
              <b>No household</b>
              <small>Create a home</small>
            </Link>
          )}
        </div>
        <Button
          className="sidebar-add button-primary"
          data-needs-members={needsMembers || undefined}
          disabled={!activeMembers.length || Boolean(home?.archivedAt)}
          onClick={() => setBillOpen(true)}
        >
          <Plus /> Add bill
        </Button>
        <nav className="primary-nav">
          {nav.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              aria-current={pathname === to ? 'page' : undefined}
              className={`nav-link ${pathname === to ? 'active' : ''}`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Button
            variant="ghost"
            type="button"
            className="nav-link h-auto justify-start"
            onClick={() => setHomeOpen(true)}
          >
            <Plus size={18} />
            <span>Create household</span>
          </Button>
          <Button
            variant="ghost"
            type="button"
            className="profile-chip h-auto justify-start"
            aria-label={`Sign out ${name}`}
            title="Sign out"
            onClick={() => void signOut()}
            disabled={isSigningOut}
          >
            <span className="profile-avatar">{name.charAt(0).toUpperCase()}</span>
            <span className="profile-copy">
              <b>{name}</b>
              <small>{user?.email ?? 'Sign out'}</small>
            </span>
            <LogOut size={16} />
          </Button>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div className="mobile-header-brand">
            {mobile && (
              <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
                <DialogTrigger asChild>
                  <Button
                    variant="ghost"
                    type="button"
                    className="mobile-nav-trigger"
                    aria-label="Open navigation"
                  >
                    <Menu aria-hidden="true" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="mobile-menu-drawer" aria-describedby={undefined}>
                  <DialogTitle className="mobile-menu-title">hearth</DialogTitle>
                  <label className="mobile-household-picker">
                    Household
                    <select
                      value={homeId ?? ''}
                      onChange={(event) => {
                        selectHome(event.target.value)
                        setMenuOpen(false)
                      }}
                    >
                      {!homes?.length && <option value="">No household</option>}
                      {homes?.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button
                    className="mobile-add-bill"
                    data-needs-members={needsMembers || undefined}
                    disabled={!activeMembers.length || Boolean(home?.archivedAt)}
                    onClick={() => {
                      setMenuOpen(false)
                      setBillOpen(true)
                    }}
                  >
                    <Plus aria-hidden="true" /> Add bill
                  </Button>
                  <nav className="mobile-nav-links" aria-label="Main navigation">
                    {nav.map(({ to, label, icon: Icon }) => (
                      <Link
                        key={to}
                        to={to}
                        aria-current={pathname === to ? 'page' : undefined}
                        onClick={() => setMenuOpen(false)}
                      >
                        <Icon size={18} aria-hidden="true" /> {label}
                      </Link>
                    ))}
                  </nav>
                  <div className="mobile-menu-footer">
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setMenuOpen(false)
                        setHomeOpen(true)
                      }}
                    >
                      <Plus aria-hidden="true" /> Create household
                    </Button>
                    <div className="mobile-menu-account">
                      <span className="avatar-button" aria-hidden="true">
                        {name.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <strong>{name}</strong>
                        {user?.email && <small>{user.email}</small>}
                      </div>
                    </div>
                    <Button variant="ghost" disabled={isSigningOut} onClick={() => void signOut()}>
                      <LogOut aria-hidden="true" /> Sign out
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            )}
            <Link to="/dashboard" className="brand">
              <span className="brand-mark">h</span>
              <span>hearth</span>
            </Link>
          </div>
          <div className="topbar-title">
            {nav.find((item) => item.to === pathname)?.label ?? 'Bill details'}
          </div>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
      <BillDialog key={homeId} open={billOpen} onClose={() => setBillOpen(false)} />
      <HomeDialog open={homeOpen} onClose={() => setHomeOpen(false)} />
    </div>
  )
}
