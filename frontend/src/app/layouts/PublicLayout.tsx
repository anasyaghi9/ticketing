import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { LogOut, Menu, Ticket, X } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { useLogout } from '@/features/auth/hooks'
import { Button, buttonClass } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { ToastViewport } from '@/components/feedback/Toast'

const link = ({ isActive }: { isActive: boolean }) => cn('rounded-lg px-3 py-2 text-sm font-medium', isActive ? 'bg-blue-700/10 text-blue-700' : 'text-text hover:bg-bg')

export function PublicLayout() {
  const user = useAuthStore((s) => s.user)
  const status = useAuthStore((s) => s.status)
  const logout = useLogout()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const items = (
    <>
      <NavLink to="/events" className={link} onClick={close}>Events</NavLink>
      {user && <NavLink to="/bookings" className={link} onClick={close}>My bookings</NavLink>}
      {user?.role === 'organizer' && <NavLink to="/organizer" className={link} onClick={close}>Organizer</NavLink>}
      {user && <NavLink to="/profile" className={link} onClick={close}>Profile</NavLink>}
    </>
  )
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold text-navy-950"><span className="rounded-lg bg-navy-950 p-1.5 text-sky-300"><Ticket className="size-4" aria-hidden /></span>Ticketing</Link>
          <nav aria-label="Main" className="ml-4 hidden items-center gap-1 md:flex">{items}</nav>
          <div className="ml-auto hidden items-center gap-2 md:flex">
            {status === 'authenticated' ? (
              <><span className="text-sm text-muted">{user?.username}</span><Button variant="outline" size="sm" onClick={() => { logout(); nav('/') }}><LogOut className="size-4" aria-hidden />Sign out</Button></>
            ) : status === 'anonymous' ? (
              <><Link to="/login" className={buttonClass('ghost', 'sm')}>Sign in</Link><Link to="/register" className={buttonClass('primary', 'sm')}>Create account</Link></>
            ) : null}
          </div>
          <button className="ml-auto rounded-lg p-2 md:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? <X className="size-5" /> : <Menu className="size-5" />}</button>
        </div>
        {open && (
          <div className="border-t border-border px-4 pb-4 pt-2 md:hidden">
            <nav aria-label="Mobile" className="flex flex-col gap-1">{items}</nav>
            <div className="mt-3 flex gap-2">
              {status === 'authenticated'
                ? <Button variant="outline" className="w-full" onClick={() => { logout(); close(); nav('/') }}>Sign out</Button>
                : <><Link to="/login" onClick={close} className={buttonClass('outline', 'md', 'flex-1')}>Sign in</Link><Link to="/register" onClick={close} className={buttonClass('primary', 'md', 'flex-1')}>Create account</Link></>}
            </div>
          </div>
        )}
      </header>
      <main id="main" className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 sm:px-6"><Outlet /></main>
      <footer className="border-t border-border bg-surface py-6 text-center text-sm text-muted">Ticketing: Discover. Book. Experience.</footer>
      <ToastViewport />
    </div>
  )
}
