import { Link } from 'react-router-dom'
import { ArrowRight, CreditCard, Search, Armchair } from 'lucide-react'
import { Reveal } from '@/components/shared/Motion'
import { useT } from '@/i18n'
import { Sparkle } from './HeroArt'
import './hero.css'

const STEPS = [
  { icon: Search, title: 'Discover', text: 'Browse upcoming events and find the one you want to be at.' },
  { icon: Armchair, title: 'Pick your seat', text: 'Choose an exact seat on the live map. We hold it for you for 10 minutes.' },
  { icon: CreditCard, title: 'Pay and enjoy', text: 'Complete your payment from My bookings to confirm your ticket.' },
]

export function HowItWorks() {
  const { t } = useT()
  return (
    <>
      <section aria-labelledby="how-title" className="mx-auto w-full max-w-[1280px] px-4 pb-16 sm:px-6">
        <Reveal><h2 id="how-title" className="text-center text-2xl font-bold sm:text-3xl">{t('How it works')}</h2></Reveal>
        <ol className="mt-8 grid gap-5 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title}>
              <Reveal delay={i * 120} className="h-full">
                <div className="step-card relative h-full overflow-hidden rounded-[20px] border border-border bg-surface p-6 shadow-[0_2px_10px_-4px_rgba(11,31,73,0.12)]">
                  <span className="absolute end-5 top-3 text-6xl font-extrabold text-blue-700/[0.07]" aria-hidden>{i + 1}</span>
                  <span className="step-icon grid size-12 place-items-center rounded-2xl text-white"><Icon className="size-6" aria-hidden /></span>
                  <h3 className="mt-4 text-lg">{t(title)}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{t(text)}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>
      <section aria-label={t('Browse events')} className="mx-auto w-full max-w-[1280px] px-4 pb-16 sm:px-6">
        <Reveal>
          <div className="hero relative overflow-hidden rounded-[28px] px-6 py-12 text-center sm:py-16">
            <div className="hero-glow hero-glow--blue hero-glow-motion left-[-10%] top-[-40%] h-[140%] w-[50%]" aria-hidden />
            <div className="hero-glow hero-glow--purple hero-glow-motion bottom-[-50%] right-[-8%] h-[150%] w-[50%]" aria-hidden />
            <Sparkle className="twinkle absolute left-[12%] top-[22%] w-5" style={{ ['--td' as string]: '0s' }} />
            <Sparkle className="twinkle absolute bottom-[20%] right-[14%] w-4" style={{ ['--td' as string]: '-1.4s' }} />
            <h2 className="mx-auto max-w-[22ch] text-2xl font-extrabold !text-white sm:text-4xl">{t('Your next unforgettable night is one seat away.')}</h2>
            <p className="mx-auto mt-3 max-w-md text-[var(--h-muted)]">{t('See what is on and grab the best seat before it is gone.')}</p>
            <Link to="/events" className="hero-cta mt-7 inline-flex h-12 items-center justify-center gap-2 rounded-full px-7 font-semibold text-white">
              {t('Browse events')}<ArrowRight className="size-5 rtl:-scale-x-100" aria-hidden />
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  )
}
