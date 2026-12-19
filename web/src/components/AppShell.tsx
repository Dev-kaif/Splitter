import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import {
  Activity,
  Check,
  ChevronDown,
  CircleUserRound,
  House,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  Users,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useSignOut } from '../hooks/useSignOut'
import { authClient } from '../lib/auth/client'
import { HomeDialog } from './dialogs/HomeDialog'
import { useHousehold } from './HouseholdContext'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'

const nav = [
  { to: '/dashboard', label: 'Overview', icon: House },
  { to: '/bills', label: 'Bills', icon: ReceiptText },
  { to: '/balances', label: 'Balances', icon: Activity },
  { to: '/setup', label: 'Household', icon: Users },
  { to: '/account', label: 'Account', icon: CircleUserRound },
] as const

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [homeOpen, setHomeOpen] = useState(false)

  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  const session = authClient.useSession()
  const { signOut, isSigningOut } = useSignOut()
  const { home, homes, homeId, selectHome, isHomesPending } = useHousehold()
  const user = session.data?.user
  const name = user?.name || user?.email || 'Your account'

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
          {homes?.length ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  type="button"
                  className="home-switcher-trigger h-auto justify-start"
                  aria-label={`Change household. Current household: ${home?.name ?? 'loading'}`}
                  disabled={isHomesPending}
                >
                  <span className="home-switcher-copy">
                    <b>{home?.name ?? 'Loading household…'}</b>
                    <small>Active household</small>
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
                      onSelect={() => selectHome(item.id)}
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
            <Link to="/setup" className="home-select-wrap">
              <b>{isHomesPending ? 'Loading homes…' : 'No household'}</b>
              <small>{isHomesPending ? 'Your homes' : 'Create a home'}</small>
            </Link>
          )}
        </div>
        <p className="nav-caption">MENU</p>
        <nav className="primary-nav">
          {nav.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className={`nav-link ${pathname === to ? 'active' : ''}`}>
              <Icon size={18} />
              <span>{label}</span>
              {label === 'Balances' && <span className="nav-indicator" />}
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
            onClick={() => void signOut()}
            disabled={isSigningOut}
          >
            <span className="profile-avatar">{name.charAt(0).toUpperCase()}</span>
            <span className="profile-copy">
              <b>{name}</b>
              <small>Sign out</small>
            </span>
            <LogOut size={16} />
          </Button>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <Button
            variant="ghost"
            type="button"
            className="mobile-brand h-auto"
            aria-label="Open navigation"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X /> : <Menu />}
            <span>
              hearth<span className="brand-dot">.</span>
            </span>
          </Button>
          <div className="topbar-title">
            {nav.find((item) => item.to === pathname)?.label ?? 'Bill details'}
          </div>
          <div className="topbar-right">
            <Link to="/account" className="avatar-button" aria-label="Account">
              {name.charAt(0).toUpperCase()}
            </Link>
          </div>
        </header>
        {menuOpen && (
          <div className="mobile-menu">
            {nav.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={`nav-link ${pathname === to ? 'active' : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                <Icon size={18} />
                {label}
              </Link>
            ))}
            <Button
              variant="ghost"
              type="button"
              className="nav-link h-auto justify-start"
              onClick={() => {
                setMenuOpen(false)
                setHomeOpen(true)
              }}
            >
              <Plus size={18} />
              Create household
            </Button>
          </div>
        )}
        <main className="page-content">
          <Outlet />
        </main>
        <nav className="bottom-nav">
          {nav.slice(0, 4).map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className={pathname === to ? 'active' : ''}>
              <Icon size={19} />
              <small>{label === 'Overview' ? 'Home' : label}</small>
            </Link>
          ))}
        </nav>
      </div>
      <HomeDialog open={homeOpen} onClose={() => setHomeOpen(false)} />
    </div>
  )
}
