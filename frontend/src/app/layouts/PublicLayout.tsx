import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Languages, LogOut, Menu, X } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { useLogout } from '@/features/auth/hooks'
import { Button, buttonClass } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { ToastViewport } from '@/components/feedback/Toast'
import { BandSlotContext } from '@/components/ui/Card'
import { useLang, useT } from '@/i18n'
import '@/features/home/hero.css'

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
  const { t, lang } = useT()
  const setLang = useLang((s) => s.setLang)
  const user = useAuthStore((s) => s.user)
  const status = useAuthStore((s) => s.status)
  const logout = useLogout()
  const nav = useNavigate()
  const loc = useLocation()
  const isHome = loc.pathname === '/'
    const [open, setOpen] = useState(false)
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const close = () => setOpen(false)

  // On the home page the navbar floats over the dark hero; everywhere else it is the plain light bar.
  const link = ({ isActive }: { isActive: boolean }) => cn(
    'rounded-lg px-3 py-2 text-sm font-medium',
    isActive ? 'bg-white/15 text-white' : 'text-white/85 hover:bg-white/10 hover:text-white',
  )
  const items = (
    <>
      <NavLink to="/events" className={link} onClick={close}>{t('Events')}</NavLink>
      {user && <NavLink to="/bookings" className={link} onClick={close}>{t('My bookings')}</NavLink>}
      {user?.role === 'organizer' && <NavLink to="/organizer" className={link} onClick={close}>{t('Organizer')}</NavLink>}
      {user && <NavLink to="/profile" className={link} onClick={close}>{t('Profile')}</NavLink>}
    </>
  )
  const toggleLang = () => setLang(lang === 'ar' ? 'en' : 'ar')
  const langButton = (
    <button type="button" onClick={toggleLang} lang={lang === 'ar' ? 'en' : 'ar'} aria-label={t(lang === 'ar' ? 'Switch language to English' : 'Switch language to Arabic')}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 px-3 text-sm font-medium text-white/90 hover:bg-white/10 hover:text-white">
      <Languages className="size-4" aria-hidden />{lang === 'ar' ? 'English' : 'العربية'}
    </button>
  )
  const signOut = () => { logout(); close(); nav('/') }

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">{t('Skip to content')}</a>
      <header className="absolute inset-x-0 top-0 z-30 px-3 pt-3 sm:px-6 sm:pt-5">
        <div className={cn('mx-auto max-w-[1380px] border border-white/10 bg-[#0b1f49]/55 backdrop-blur-md', open ? 'rounded-3xl' : 'rounded-full')}>
          <div className="mx-auto flex h-16 items-center gap-4 px-4 sm:px-7">
            <Link to="/" className="flex items-center gap-2 text-lg font-bold text-white">
              <BrandMark className="size-8" />
              Ticketing
            </Link>
            <nav aria-label={t('Main')} className="ms-4 hidden items-center gap-1 md:flex">{items}</nav>
            <div className="ms-auto hidden items-center gap-2 md:flex">
              {langButton}
              {status === 'authenticated' ? (
                <>
                  <span className="text-sm text-white/85">{user?.username}</span>
                  <span className="h-5 w-px bg-white/20" aria-hidden />
                  <Button variant="ghost" size="sm" className="!text-white hover:!bg-white/10" onClick={signOut}><LogOut className="size-4 rtl:-scale-x-100" aria-hidden />{t('Sign out')}</Button>
                </>
              ) : status === 'anonymous' ? (
                <>
                  <Link to="/login" className={buttonClass('ghost', 'sm', '!text-white hover:!bg-white/10')}>{t('Sign in')}</Link>
                  <Link to="/register" className={buttonClass('primary', 'sm', '!bg-white !bg-none !text-navy-950 hover:!bg-sky-300')}>{t('Create account')}</Link>
                </>
              ) : null}
            </div>
            <button className="ms-auto rounded-lg p-2 text-white md:hidden" aria-label={open ? t('Close menu') : t('Open menu')} aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? <X className="size-5" /> : <Menu className="size-5" />}</button>
          </div>
          {open && (
            <div className="border-t border-white/10 px-4 pb-4 pt-2 md:hidden">
              <nav aria-label={t('Mobile')} className="flex flex-col gap-1">{items}</nav>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="w-full">{langButton}</span>
                {status === 'authenticated'
                  ? <Button variant="outline" className="w-full" onClick={signOut}>{t('Sign out')}</Button>
                  : <><Link to="/login" onClick={close} className={buttonClass('outline', 'md', 'flex-1')}>{t('Sign in')}</Link><Link to="/register" onClick={close} className={buttonClass('primary', 'md', 'flex-1')}>{t('Create account')}</Link></>}
              </div>
            </div>
          )}
        </div>
      </header>
      {!isHome && (
        <div className="hero relative">
          <div className="hero-glow hero-glow--blue left-[-10%] top-[-40%] h-[120%] w-[50%]" aria-hidden />
          <div className="hero-glow hero-glow--purple bottom-[-50%] right-[-8%] h-[130%] w-[45%]" aria-hidden />
          <div ref={setSlot} className="mx-auto min-h-[6rem] max-w-[1280px] px-4 pb-16 pt-28 sm:px-6 sm:pb-20 sm:pt-32" />
          <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className="absolute inset-x-0 bottom-[-1px] h-10 w-full sm:h-14" aria-hidden focusable="false">
            <path d="M0 80V40C240 6 520 4 760 28C1020 54 1240 62 1440 24V80Z" style={{ fill: 'var(--color-bg)' }} />
          </svg>
        </div>
      )}
      <BandSlotContext.Provider value={isHome ? null : slot}>
        <main id="main" className={cn('flex-1', isHome ? 'w-full' : 'mx-auto w-full max-w-[1280px] px-4 pb-10 pt-2 sm:px-6')}><div key={loc.pathname} className="page-in"><Outlet /></div></main>
      </BandSlotContext.Provider>
      <footer className="bg-[#061638] py-7 text-center text-sm text-[#b9c8e5]">{t('Ticketing: Discover. Book. Experience.')}</footer>
      <ToastViewport />
    </div>
  )
}
