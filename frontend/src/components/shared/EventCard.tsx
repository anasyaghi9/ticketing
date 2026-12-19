import { Link } from 'react-router-dom'
import { CalendarDays, MapPin, ArrowUpRight } from 'lucide-react'
import type { EventSummary } from '@/types/api'
import { formatDateTime, monthDay } from '@/utils/format'

export function EventCard({ event }: { event: EventSummary }) {
  const { month, day } = monthDay(event.starts_at)
  return (
    <Link to={`/events/${event.id}`} className="group flex flex-col overflow-hidden rounded-[14px] border border-border bg-surface transition hover:-translate-y-0.5 hover:border-blue-500/50 hover:shadow-md">
      <div className="relative flex h-32 items-end bg-navy-950 p-4" aria-hidden>
        <div className="absolute inset-0 opacity-40" style={{ backgroundImage: 'radial-gradient(circle at 80% 20%, var(--color-sky-300), transparent 55%)' }} />
        <div className="relative rounded-lg bg-surface px-3 py-1.5 text-center leading-tight">
          <div className="text-[11px] font-semibold tracking-wider text-blue-700">{month}</div>
          <div className="text-xl font-bold text-navy-950">{day}</div>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="flex items-start justify-between gap-2 text-lg leading-snug">
          <span>{event.title}</span>
          <ArrowUpRight className="mt-1 size-4 shrink-0 text-muted transition group-hover:text-blue-700" aria-hidden />
        </h3>
        <p className="flex items-center gap-2 text-sm text-muted"><MapPin className="size-4 shrink-0" aria-hidden />{event.venue}</p>
        <p className="flex items-center gap-2 text-sm text-muted"><CalendarDays className="size-4 shrink-0" aria-hidden />{formatDateTime(event.starts_at)}</p>
      </div>
    </Link>
  )
}

export function EventCardSkeleton() {
  return <div aria-hidden className="h-64 animate-pulse rounded-[14px] bg-border/60" />
}
