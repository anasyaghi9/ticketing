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
import { Button, buttonClass } from '@/components/ui/Button'
import { Card, PageHeader, SectionHeader } from '@/components/ui/Card'
import { getErrorMessage, getStatus } from '@/lib/errors'
import { formatDateTime, formatPrice } from '@/utils/format'
import type { Seat } from '@/types/api'

export function HomePage() {
  const { data, isLoading, isError, error, refetch } = useEvents(1, 6)
  return (
    <div className="space-y-14">
      <section className="overflow-hidden rounded-[18px] bg-navy-950 px-6 py-14 text-white sm:px-12 sm:py-20">
        <p className="text-sm font-medium tracking-widest text-sky-300">DISCOVER · BOOK · EXPERIENCE</p>
        <h1 className="mt-4 max-w-2xl text-4xl !text-white sm:text-5xl">Find your next night out, and pick the exact seat.</h1>
        <p className="mt-4 max-w-xl text-lg text-white/75">Browse upcoming events, see live seat availability, hold your seat for ten minutes and pay when you're ready.</p>
        <Link to="/events" className={buttonClass('primary', 'lg', 'mt-8 !bg-sky-300 !text-navy-950 hover:!bg-white')}>Explore events<ArrowRight className="size-4" aria-hidden /></Link>
      </section>
      <section>
        <SectionHeader title="Upcoming events" actions={<Link to="/events" className="text-sm font-medium text-blue-700 hover:underline">View all</Link>} />
        {isError ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
          : isLoading ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <EventCardSkeleton key={i} />)}</div>
            : data && data.results.length === 0 ? <EmptyState title="No upcoming events yet" description="Check back soon. New events appear here as organizers publish them." />
              : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data?.results.map((e) => <EventCard key={e.id} event={e} />)}</div>}
      </section>
    </div>
  )
}

const PAGE_SIZE = 12
export function EventsPage() {
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const { data, isLoading, isError, error, refetch } = useEvents(page, PAGE_SIZE)
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (data?.results ?? []).filter((e) => !t || `${e.title} ${e.venue}`.toLowerCase().includes(t))
  }, [data, q])
  return (
    <div>
      <PageHeader title="Events" description="Upcoming events from all organizers." />
      <div className="relative mb-6 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input aria-label="Filter the events on this page by title or venue" placeholder="Filter this page by title or venue" value={q} onChange={(e) => setQ(e.target.value)}
          className="h-10 w-full rounded-[10px] border border-border bg-surface pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/25" />
        <p className="mt-1.5 text-xs text-muted">Filters only the events loaded on this page.</p>
      </div>
      {isError ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        : isLoading ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <EventCardSkeleton key={i} />)}</div>
          : shown.length === 0 ? <EmptyState title={q ? 'No matches on this page' : 'No upcoming events'} description={q ? 'Try another word, or move to the next page.' : 'Nothing is scheduled right now.'} />
            : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shown.map((e) => <EventCard key={e.id} event={e} />)}</div>}
      {data && <Pagination page={page} count={data.count} pageSize={PAGE_SIZE} onChange={setPage} />}
    </div>
  )
}

export function EventDetailPage() {
  const id = Number(useParams().id)
  const { data: event, isLoading, isError, error, refetch } = useEvent(id)
  const user = useAuthStore((s) => s.user)
  const nav = useNavigate()
  const loc = useLocation()
  const book = useBookSeat()
  const [selected, setSelected] = useState<Seat | null>(null)
  const [conflict, setConflict] = useState('')

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-72" /></div>
  if (isError || !event) return <ErrorState message={getStatus(error) === 404 ? 'This event does not exist or is no longer available.' : getErrorMessage(error)} onRetry={getStatus(error) === 404 ? undefined : () => refetch()} />

  const current = selected && event.seats.find((s) => s.id === selected.id && s.is_available) ? selected : null
  const onBook = () => {
    if (!current) return
    if (!user) return nav('/login', { state: { from: loc.pathname } })
    setConflict('')
    book.mutate(current.id, {
      onSuccess: () => { setSelected(null); toast.success('Seat held for 10 minutes. Complete payment from My bookings.'); nav('/bookings') },
      onError: (e) => {
        setSelected(null)
        if (getStatus(e) === 409) setConflict(getErrorMessage(e, 'That seat was just taken. The seat map has been refreshed.'))
        else toast.error(getErrorMessage(e))
      },
    })
  }
  const availableCount = event.seats.filter((s) => s.is_available).length

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl">{event.title}</h1>
          <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-muted">
            <span className="flex items-center gap-2"><MapPin className="size-4" aria-hidden />{event.venue}</span>
            <span className="flex items-center gap-2"><CalendarDays className="size-4" aria-hidden />{formatDateTime(event.starts_at)}</span>
          </p>
          {event.description && <p className="mt-4 max-w-2xl whitespace-pre-line text-text/85">{event.description}</p>}
        </div>
        <Card>
          <SectionHeader title="Choose your seat" description={`${availableCount} of ${event.seats.length} seats available. One seat per booking, up to 4 per event.`} />
          {conflict && <div className="mb-4"><InlineAlert tone="warning">{conflict}</InlineAlert></div>}
          <SeatPicker seats={event.seats} selectedId={current?.id ?? null} onSelect={setSelected} />
        </Card>
      </div>
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Card className="space-y-4">
          <h2 className="text-lg">Your seat</h2>
          {current ? (
            <>
              <div className="rounded-[12px] bg-bg p-4"><p className="text-sm text-muted">Seat</p><p className="text-2xl font-bold text-navy-950">{current.label}</p><p className="mt-1 text-sm text-muted">Price {formatPrice(current.price)}</p></div>
              <p className="text-xs text-muted">Booking holds this seat for 10 minutes. You pay afterwards from My bookings.</p>
              <Button className="w-full" size="lg" onClick={onBook} loading={book.isPending}>{user ? 'Book this seat' : 'Sign in to book'}</Button>
            </>
          ) : <p className="text-sm text-muted">Select an available seat on the map.</p>}
        </Card>
      </aside>
    </div>
  )
}
