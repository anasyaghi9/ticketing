import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu, Ticket, X } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { useLogout } from '@/features/auth/hooks'
import { Button, buttonClass } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { ToastViewport } from '@/components/feedback/Toast'

function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <rect x="7" y="14" width="50" height="36" rx="8" fill="#168BFF" />
      <path d="M17 14v36M47 14v36" stroke="#061638" strokeWidth="2" strokeDasharray="3 4" />
      <path d="m32 21 3.2 6.5 7.2 1-5.2 5.1 1.2 7.2-6.4-3.4-6.4 3.4 1.2-7.2-5.2-5.1 7.2-1L32 21Z" fill="#061638" />
    </svg>
  )
}

export function PublicLayout() {
  const user = useAuthStore((s) => s.user)
  const status = useAuthStore((s) => s.status)
  const logout = useLogout()
  const nav = useNavigate()
  const isHome = useLocation().pathname === '/'
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  // On the home page the navbar floats over the dark hero; everywhere else it is the plain light bar.
  const link = ({ isActive }: { isActive: boolean }) => cn(
    'rounded-lg px-3 py-2 text-sm font-medium',
    isHome
      ? (isActive ? 'bg-white/15 text-white' : 'text-white/85 hover:bg-white/10 hover:text-white')
      : (isActive ? 'bg-blue-700/10 text-blue-700' : 'text-text hover:bg-bg'),
  )
  const items = (
    <>
      <NavLink to="/events" className={link} onClick={close}>Events</NavLink>
      {user && <NavLink to="/bookings" className={link} onClick={close}>My bookings</NavLink>}
      {user?.role === 'organizer' && <NavLink to="/organizer" className={link} onClick={close}>Organizer</NavLink>}
      {user && <NavLink to="/profile" className={link} onClick={close}>Profile</NavLink>}
    </>
  )
  const signOut = () => { logout(); close(); nav('/') }

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>
      <header className={cn(isHome ? 'absolute inset-x-0 top-0 z-30 px-3 pt-3 sm:px-6 sm:pt-5' : 'sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur')}>
        <div className={cn(isHome && 'mx-auto max-w-[1380px] border border-white/10 bg-[#0b1f49]/55 backdrop-blur-md', isHome && (open ? 'rounded-3xl' : 'rounded-full'))}>
          <div className={cn('mx-auto flex items-center gap-4', isHome ? 'h-16 px-4 sm:px-7' : 'h-16 max-w-[1280px] px-4 sm:px-6')}>
            <Link to="/" className={cn('flex items-center gap-2 text-lg font-bold', isHome ? 'text-white' : 'text-navy-950')}>
              {isHome
                ? <BrandMark className="size-8" />
                : <span className="rounded-lg bg-navy-950 p-1.5 text-sky-300"><Ticket className="size-4" aria-hidden /></span>}
              Ticketing
            </Link>
            <nav aria-label="Main" className="ml-4 hidden items-center gap-1 md:flex">{items}</nav>
            <div className="ml-auto hidden items-center gap-2 md:flex">
              {status === 'authenticated' ? (
                <>
                  <span className={cn('text-sm', isHome ? 'text-white/85' : 'text-muted')}>{user?.username}</span>
                  {isHome && <span className="h-5 w-px bg-white/20" aria-hidden />}
                  <Button variant={isHome ? 'ghost' : 'outline'} size="sm" className={cn(isHome && '!text-white hover:!bg-white/10')} onClick={signOut}><LogOut className="size-4" aria-hidden />Sign out</Button>
                </>
              ) : status === 'anonymous' ? (
                <>
                  <Link to="/login" className={buttonClass('ghost', 'sm', isHome ? '!text-white hover:!bg-white/10' : undefined)}>Sign in</Link>
                  <Link to="/register" className={buttonClass('primary', 'sm', isHome ? '!bg-white !text-navy-950 hover:!bg-sky-300' : undefined)}>Create account</Link>
                </>
              ) : null}
            </div>
            <button className={cn('ml-auto rounded-lg p-2 md:hidden', isHome && 'text-white')} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? <X className="size-5" /> : <Menu className="size-5" />}</button>
          </div>
          {open && (
            <div className={cn('px-4 pb-4 pt-2 md:hidden', isHome ? 'border-t border-white/10' : 'border-t border-border')}>
              <nav aria-label="Mobile" className="flex flex-col gap-1">{items}</nav>
              <div className="mt-3 flex gap-2">
                {status === 'authenticated'
                  ? <Button variant="outline" className="w-full" onClick={signOut}>Sign out</Button>
                  : <><Link to="/login" onClick={close} className={buttonClass('outline', 'md', 'flex-1')}>Sign in</Link><Link to="/register" onClick={close} className={buttonClass('primary', 'md', 'flex-1')}>Create account</Link></>}
              </div>
            </div>
          )}
        </div>
      </header>
      <main id="main" className={cn('flex-1', isHome ? 'w-full' : 'mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6')}><Outlet /></main>
      <footer className="border-t border-border bg-surface py-6 text-center text-sm text-muted">Ticketing: Discover. Book. Experience.</footer>
      <ToastViewport />
    </div>
  )
}
