import { Link } from 'react-router-dom'
import { CalendarDays, MapPin, ArrowUpRight } from 'lucide-react'
import type { EventSummary } from '@/types/api'
import { formatDateTime, monthDay } from '@/utils/format'

export function EventCard({ event }: { event: EventSummary }) {
  const { month, day } = monthDay(event.starts_at)
  return (
    <Link to={`/events/${event.id}`} className="group flex flex-col overflow-hidden rounded-[20px] border border-border bg-surface shadow-[0_2px_10px_-4px_rgba(11,31,73,0.12)] transition hover:-translate-y-1 hover:border-blue-500/50 hover:shadow-[0_18px_36px_-14px_rgba(40,80,200,0.35)]">
      <div className="relative flex h-36 items-end overflow-hidden bg-[linear-gradient(115deg,#061638,#0b1f49_55%,#101b55)] p-4" aria-hidden>
        <div className="absolute inset-0 opacity-70" style={{ backgroundImage: 'radial-gradient(circle at 85% 15%, rgba(22,139,255,.55), transparent 55%), radial-gradient(circle at 10% 110%, rgba(129,59,255,.5), transparent 55%)' }} />
        <div className="relative rounded-xl bg-white/95 px-3 py-1.5 text-center leading-tight shadow">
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
  return <div aria-hidden className="h-64 animate-pulse rounded-[20px] bg-border/60" />
}
