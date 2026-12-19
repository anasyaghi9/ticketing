import type { ReactNode } from 'react'
import type { Booking } from '@/types/api'
import { Card } from '../ui/Card'
import { StatusBadge } from '../ui/Badge'
import { Countdown } from './Countdown'
import { formatDateTime } from '@/utils/format'
import { useT } from '@/i18n'

export function BookingCard({ booking, actions, onExpire }: { booking: Booking; actions?: ReactNode; onExpire?: () => void }) {
  const { t } = useT()
  return (
    <Card className="flex flex-wrap items-center gap-4">
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-base">{booking.event_title}</h3>
        <p className="mt-0.5 text-sm text-muted">{t('Seat {seat} · booked {date}', { seat: booking.seat_label, date: formatDateTime(booking.created_at) })}</p>
        {booking.status === 'pending' && booking.hold_expires_at && (
          <p className="mt-1.5 text-sm text-[#8a5d08]">{t('Held for you:')} <Countdown expiresAt={booking.hold_expires_at} onExpire={onExpire} /></p>
        )}
      </div>
      <StatusBadge status={booking.status} />
      {actions && <div className="flex gap-2">{actions}</div>}
    </Card>
  )
}

export function BookingSummary({ eventTitle, seatLabel, price, expiresAt }: { eventTitle: string; seatLabel: string; price?: string; expiresAt?: string | null }) {
  const { t } = useT()
  return (
    <div className="rounded-[12px] bg-bg p-4 text-sm">
      <p className="font-semibold text-navy-950">{eventTitle}</p>
      <p className="mt-1 text-muted">{t('Seat')} {seatLabel}{price ? ` · ${price}` : ''}</p>
      {expiresAt && <p className="mt-2 text-[#8a5d08]">{t('Hold ends in')} <Countdown expiresAt={expiresAt} /></p>}
    </div>
  )
}
