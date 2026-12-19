import { useMemo } from 'react'
import type { Seat } from '@/types/api'
import { cn } from '../ui/cn'
import { formatPrice } from '@/utils/format'

/** Groups seats by the letters in their label (A1 -> row A), keeping the backend's labels and prices untouched. */
function group(seats: Seat[]) {
  const rows = new Map<string, Seat[]>()
  for (const s of seats) {
    const row = s.label.match(/^\D*/)?.[0] || 'Seats'
    rows.set(row, [...(rows.get(row) ?? []), s])
  }
  const num = (l: string) => parseInt(l.replace(/\D/g, ''), 10) || 0
  return [...rows.entries()].map(([row, list]) => [row, [...list].sort((a, b) => num(a.label) - num(b.label))] as const)
}

export function SeatPicker({ seats, selectedId, onSelect }: { seats: Seat[]; selectedId: number | null; onSelect: (s: Seat) => void }) {
  const rows = useMemo(() => group(seats), [seats])
  if (seats.length === 0) return <p className="text-sm text-muted">No seats have been added to this event yet.</p>
  return (
    <div>
      <div aria-hidden className="mx-auto mb-6 max-w-md rounded-full bg-[linear-gradient(90deg,#061638,#101b55)] py-2 text-center text-xs font-semibold tracking-[0.3em] text-white shadow-[0_10px_26px_-10px_rgba(80,100,255,0.7)]">STAGE</div>
      <div className="space-y-2 overflow-x-auto pb-2" role="group" aria-label="Seat map">
        {rows.map(([row, list]) => (
          <div key={row} className="flex min-w-max items-center justify-center gap-1.5">
            <span className="w-8 text-right text-xs font-medium text-muted">{row}</span>
            {list.map((s) => {
              const selected = s.id === selectedId
              return (
                <button key={s.id} type="button" disabled={!s.is_available} onClick={() => onSelect(s)} aria-pressed={selected}
                  aria-label={`Seat ${s.label}, ${formatPrice(s.price)}, ${s.is_available ? 'available' : 'taken'}${selected ? ', selected' : ''}`}
                  title={`${s.label} · ${formatPrice(s.price)}`}
                  className={cn('size-8 rounded-md text-[11px] font-medium transition-colors',
                    selected ? 'bg-[linear-gradient(135deg,#813bff,#35bfff)] text-white ring-2 ring-sky-300'
                      : s.is_available ? 'border border-blue-500/40 bg-blue-500/10 text-blue-700 hover:bg-blue-500/25'
                        : 'cursor-not-allowed bg-border text-muted/60 line-through')}>
                  {s.label.replace(/^\D+/, '')}
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <ul className="mt-5 flex flex-wrap justify-center gap-5 text-xs text-muted" aria-hidden>
        <li className="flex items-center gap-2"><span className="size-3.5 rounded border border-blue-500/40 bg-blue-500/10" />Available</li>
        <li className="flex items-center gap-2"><span className="size-3.5 rounded bg-[linear-gradient(135deg,#813bff,#35bfff)]" />Selected</li>
        <li className="flex items-center gap-2"><span className="size-3.5 rounded bg-border" />Taken</li>
      </ul>
    </div>
  )
}
