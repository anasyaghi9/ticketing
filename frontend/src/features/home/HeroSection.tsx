import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays } from 'lucide-react'
import { CrowdSilhouette, HeroVisual } from './HeroArt'
import { useT } from '@/i18n'
import './hero.css'

export function HeroSection() {
  const { t, rtl } = useT()
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-glow hero-glow--blue left-[-10%] top-[-20%] h-[70%] w-[55%]" aria-hidden />
      <div className="hero-glow hero-glow--purple bottom-[-20%] right-[-10%] h-[80%] w-[60%]" aria-hidden />
      <CrowdSilhouette className="pointer-events-none absolute bottom-0 left-0 -z-[1] h-36 w-[70%] sm:h-48" />

      <div className="mx-auto grid max-w-[1380px] items-center gap-10 px-4 pb-36 pt-28 sm:px-6 sm:pt-32 lg:grid-cols-[1.02fr_1fr] lg:gap-4 lg:pb-44 lg:pt-36">
        <div className="relative z-10">
          <p style={{ ["--i" as string]: 0 }} className="hero-rise inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.07] px-4 py-2 text-xs font-semibold tracking-[0.14em] rtl:tracking-normal text-[var(--h-text)] backdrop-blur sm:text-sm">
            <CalendarDays className="size-4 text-[var(--h-blue-400)]" aria-hidden />
            {t('DISCOVER • BOOK • ENJOY')}
          </p>
          <h1 id="hero-title" style={{ ["--i" as string]: 1 }} className="hero-rise mt-6 max-w-[16ch] text-[clamp(2.5rem,5.6vw,4.9rem)] font-extrabold leading-[1.04] tracking-tight !text-white">
            {rtl ? <>اعثر على <span className="hero-gradient-blue">فعاليتك</span> القادمة، واختر المقعد{' '}</> : <>Find your next <span className="hero-gradient-blue">event</span>, and pick the{' '}</>}
            <span className="relative inline-block">
              <span className="hero-gradient-purple">{rtl ? 'المثالي' : 'perfect'}</span>
              <svg viewBox="0 0 220 16" className="absolute -bottom-2 left-0 h-3 w-full" preserveAspectRatio="none" aria-hidden focusable="false">
                <path className="hero-draw" pathLength="1" d="M2 12C50 2 130 2 218 8" fill="none" stroke="#813bff" strokeWidth="3.5" strokeLinecap="round" />
              </svg>
            </span>{rtl ? '.' : ' seat.'}
          </h1>
          <p style={{ ["--i" as string]: 3 }} className="hero-rise mt-8 max-w-[34rem] text-base leading-relaxed text-[var(--h-muted)] sm:text-lg">
            {t('Browse upcoming events, get your tickets in seconds, and enjoy unforgettable experiences.')}
          </p>
          <div style={{ ["--i" as string]: 4 }} className="hero-rise mt-9">
            <Link to="/events" className="hero-cta inline-flex h-14 items-center justify-center gap-2 rounded-full px-8 text-base font-semibold text-white">
              {t('Explore Events')}<ArrowRight className="size-5 rtl:-scale-x-100" aria-hidden />
            </Link>
          </div>
        </div>
        <HeroVisual />
      </div>

      <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-[-1px] h-14 w-full sm:h-24" aria-hidden focusable="false">
        <path d="M0 120V64C180 14 380 6 640 34C900 62 1160 104 1440 34V120Z" style={{ fill: 'var(--color-bg)' }} />
      </svg>
    </section>
  )
}
