import { Link } from 'react-router-dom'
import { CalendarDays, MapPin, ArrowUpRight } from 'lucide-react'
import type { EventSummary } from '@/types/api'
import { formatDateTime, monthDay } from '@/utils/format'
import { CoverArt } from './CoverArt'
import { useT } from '@/i18n'

export function EventCard({ event }: { event: EventSummary }) {
  useT() // re-render when the language changes so dates are reformatted
  const { month, day } = monthDay(event.starts_at)
  return (
    <Link to={`/events/${event.id}`} className="event-card group flex h-full flex-col overflow-hidden rounded-[20px] border border-border bg-surface shadow-[0_2px_10px_-4px_rgba(11,31,73,0.12)] transition hover:-translate-y-1 hover:border-blue-500/50 hover:shadow-[0_18px_36px_-14px_rgba(40,80,200,0.35)]">
      <div className="relative">
        <CoverArt event={event} className="h-44" />
        <div className="absolute bottom-3 start-4 rounded-xl bg-white/95 px-3 py-1.5 text-center leading-tight shadow-lg" aria-hidden>
          <div className="text-[11px] font-semibold tracking-wider text-blue-700">{month}</div>
          <div className="text-xl font-bold text-navy-950">{day}</div>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="flex items-start justify-between gap-2 text-lg leading-snug">
          <span>{event.title}</span>
          <ArrowUpRight className="mt-1 size-4 shrink-0 rtl:-scale-x-100 text-muted transition group-hover:text-blue-700" aria-hidden />
        </h3>
        <p className="flex items-center gap-2 text-sm text-muted"><MapPin className="size-4 shrink-0" aria-hidden />{event.venue}</p>
        <p className="flex items-center gap-2 text-sm text-muted"><CalendarDays className="size-4 shrink-0" aria-hidden />{formatDateTime(event.starts_at)}</p>
      </div>
    </Link>
  )
}

export function EventCardSkeleton() {
  return <div aria-hidden className="h-64 animate-pulse rounded-[20px] bg-border/60" />
}
