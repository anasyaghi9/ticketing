import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useCancelBooking, useMyBookings } from './hooks'
import { PaymentDialog } from '../payments/PaymentDialog'
import { BookingCard } from '@/components/shared/BookingCard'
import { Pagination } from '@/components/shared/Pagination'
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '@/components/feedback/States'
import { ConfirmDialog } from '@/components/ui/Modal'
import { Button, buttonClass } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/Card'
import { toast } from '@/components/feedback/Toast'
import { getErrorMessage, getStatus } from '@/lib/errors'
import type { Booking } from '@/types/api'
import { useT } from '@/i18n'

const SIZE = 20
export function BookingsPage() {
  const { t } = useT()
  const [page, setPage] = useState(1)
  const { data, isLoading, isError, error, refetch, isFetching } = useMyBookings(page)
  const cancel = useCancelBooking()
  const qc = useQueryClient()
  const [paying, setPaying] = useState<Booking | null>(null)
  const [cancelling, setCancelling] = useState<Booking | null>(null)

  const doCancel = () => {
    if (!cancelling) return
    cancel.mutate(cancelling.id, {
      onSuccess: () => { toast.success(t('Booking cancelled.')); setCancelling(null) },
      onError: (e) => {
        setCancelling(null)
        // 409: already paid, or a submitted payment is still awaiting its result. The server decides.
        toast.error(getStatus(e) === 404 ? t('This booking is no longer available.') : getErrorMessage(e))
      },
    })
  }

  return (
    <div>
      <PageHeader title={t('My bookings')} description={t('Seats you hold or have booked.')} actions={<Button variant="outline" size="sm" onClick={() => refetch()} loading={isFetching && !isLoading}>{t('Refresh')}</Button>} />
      {isError ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        : isLoading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
          : data && data.results.length === 0 ? <EmptyState title="No bookings yet" description="When you book a seat it shows up here." action={<Link to="/events" className={buttonClass()}>{t('Browse events')}</Link>} />
            : (
              <div className="space-y-3">
                <InlineAlert tone="info">Payment results arrive asynchronously. After paying, use Refresh to see whether your booking is confirmed.</InlineAlert>
                {data?.results.map((b) => (
                  <BookingCard key={b.id} booking={b} onExpire={() => qc.invalidateQueries({ queryKey: ['bookings'] })}
                    actions={b.status === 'pending' ? (
                      <>
                        <Button size="sm" onClick={() => setPaying(b)}>{t('Pay')}</Button>
                        <Button size="sm" variant="outline" onClick={() => setCancelling(b)}>{t('Cancel')}</Button>
                      </>
                    ) : undefined} />
                ))}
              </div>
            )}
      {data && <Pagination page={page} count={data.count} pageSize={SIZE} onChange={setPage} />}
      <PaymentDialog booking={paying} onClose={() => { setPaying(null); refetch() }} />
      <ConfirmDialog open={!!cancelling} danger title={t('Cancel this booking?')} message={cancelling ? t("Seat {seat} for {event} will be released. This can't be undone.", { seat: cancelling.seat_label, event: cancelling.event_title }) : ''}
        confirmLabel={t('Cancel booking')} loading={cancel.isPending} onConfirm={doCancel} onClose={() => setCancelling(null)} />
    </div>
  )
}
