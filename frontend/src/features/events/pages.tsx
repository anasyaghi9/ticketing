import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, CalendarDays, MapPin, Search } from 'lucide-react'
import { useEvent, useEvents } from './hooks'
import { useBookSeat } from '../bookings/hooks'
import { useAuthStore } from '@/stores/auth'
import { EventCard, EventCardSkeleton } from '@/components/shared/EventCard'
import { SeatPicker } from '@/components/shared/SeatPicker'
import { Pagination } from '@/components/shared/Pagination'
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/Toast'
import { Button } from '@/components/ui/Button'
import { Card, PageHeader, SectionHeader } from '@/components/ui/Card'
import { getErrorMessage, getStatus } from '@/lib/errors'
import { formatDateTime, formatPrice } from '@/utils/format'
import type { Seat } from '@/types/api'
import { HeroSection } from '@/features/home/HeroSection'
import { HowItWorks } from '@/features/home/HowItWorks'
import { Reveal } from '@/components/shared/Motion'
import { CoverArt } from '@/components/shared/CoverArt'
import { useT } from '@/i18n'

export function HomePage() {
  const { t } = useT()
  const { data, isLoading, isError, error, refetch } = useEvents(1, 6)
  return (
    <>
      <HeroSection />
      <section aria-label={t('Upcoming events')} className="mx-auto w-full max-w-[1280px] px-4 pb-14 pt-6 sm:px-6">
        <SectionHeader title="Upcoming events" actions={<Link to="/events" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline">{t('View all')}<ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden /></Link>} />
        {isError ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
          : isLoading ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <EventCardSkeleton key={i} />)}</div>
            : data && data.results.length === 0 ? <EmptyState title="No upcoming events yet" description="Check back soon. New events appear here as organizers publish them." />
              : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data?.results.map((e, i) => <Reveal key={e.id} delay={(i % 3) * 90}><EventCard event={e} /></Reveal>)}</div>}
      </section>
      <HowItWorks />
    </>
  )
}

const PAGE_SIZE = 12
export function EventsPage() {
  const { t } = useT()
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const { data, isLoading, isError, error, refetch } = useEvents(page, PAGE_SIZE)
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (data?.results ?? []).filter((e) => !needle || `${e.title} ${e.venue}`.toLowerCase().includes(needle))
  }, [data, q])
  return (
    <div>
      <PageHeader title={t('Events')} description={t('Upcoming events from all organizers.')} />
      <div className="mb-6 max-w-md">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input aria-label={t('Filter the events on this page by title or venue')} placeholder={t('Filter this page by title or venue')} dir="auto" value={q} onChange={(e) => setQ(e.target.value)}
            className="h-11 w-full rounded-full border border-border bg-surface ps-10 pe-4 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/25" />
        </div>
        <p className="mt-1.5 ps-4 text-xs text-muted">{t('Filters only the events loaded on this page.')}</p>
      </div>
      {isError ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        : isLoading ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <EventCardSkeleton key={i} />)}</div>
          : shown.length === 0 ? <EmptyState title={q ? 'No matches on this page' : 'No upcoming events'} description={q ? 'Try another word, or move to the next page.' : 'Nothing is scheduled right now.'} />
            : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shown.map((e, i) => <Reveal key={e.id} delay={(i % 3) * 90}><EventCard event={e} /></Reveal>)}</div>}
      {data && <Pagination page={page} count={data.count} pageSize={PAGE_SIZE} onChange={setPage} />}
    </div>
  )
}

export function EventDetailPage() {
  const { t } = useT()
  const id = Number(useParams().id)
  const { data: event, isLoading, isError, error, refetch } = useEvent(id)
  const user = useAuthStore((s) => s.user)
  const nav = useNavigate()
  const loc = useLocation()
  const book = useBookSeat()
  const [selected, setSelected] = useState<Seat | null>(null)
  const [conflict, setConflict] = useState('')

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-72" /></div>
  if (isError || !event) return <ErrorState message={getStatus(error) === 404 ? t('This event does not exist or is no longer available.') : getErrorMessage(error)} onRetry={getStatus(error) === 404 ? undefined : () => refetch()} />

  const current = selected && event.seats.find((s) => s.id === selected.id && s.is_available) ? selected : null
  const onBook = () => {
    if (!current) return
    if (!user) return nav('/login', { state: { from: loc.pathname } })
    setConflict('')
    book.mutate(current.id, {
      onSuccess: () => { setSelected(null); toast.success(t('Seat held for 10 minutes. Complete payment from My bookings.')); nav('/bookings') },
      onError: (e) => {
        setSelected(null)
        if (getStatus(e) === 409) setConflict(getErrorMessage(e, t('That seat was just taken. The seat map has been refreshed.')))
        else toast.error(getErrorMessage(e))
      },
    })
  }
  const availableCount = event.seats.filter((s) => s.is_available).length

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <PageHeader title={event.title} description={
          <span className="flex flex-wrap gap-x-6 gap-y-1">
            <span className="flex items-center gap-2"><MapPin className="size-4" aria-hidden />{event.venue}</span>
            <span className="flex items-center gap-2"><CalendarDays className="size-4" aria-hidden />{formatDateTime(event.starts_at)}</span>
          </span>
        } />
        <CoverArt event={event} className="max-h-[26rem] w-full rounded-[20px] shadow-[0_18px_40px_-18px_rgba(40,80,200,.5)]" />
        {event.description && <p className="max-w-2xl whitespace-pre-line text-text/85">{event.description}</p>}
        <Card>
          <SectionHeader title="Choose your seat" description={t('{n} of {total} seats available. One seat per booking, up to 4 per event.', { n: availableCount, total: event.seats.length })} />
          {conflict && <div className="mb-4"><InlineAlert tone="warning">{conflict}</InlineAlert></div>}
          <SeatPicker seats={event.seats} selectedId={current?.id ?? null} onSelect={setSelected} />
        </Card>
      </div>
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <Card className="space-y-4">
          <h2 className="text-lg">{t('Your seat')}</h2>
          {current ? (
            <>
              <div className="rounded-[12px] bg-bg p-4"><p className="text-sm text-muted">{t('Seat')}</p><p className="text-2xl font-bold text-navy-950">{current.label}</p><p className="mt-1 text-sm text-muted">{t('Price {price}', { price: formatPrice(current.price) })}</p></div>
              <p className="text-xs text-muted">{t('Booking holds this seat for 10 minutes. You pay afterwards from My bookings.')}</p>
              <Button className="w-full" size="lg" onClick={onBook} loading={book.isPending}>{user ? t('Book this seat') : t('Sign in to book')}</Button>
            </>
          ) : <p className="text-sm text-muted">{t('Select an available seat on the map.')}</p>}
        </Card>
      </aside>
    </div>
  )
}
