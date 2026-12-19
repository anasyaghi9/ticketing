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

const SIZE = 20
export function BookingsPage() {
  const [page, setPage] = useState(1)
  const { data, isLoading, isError, error, refetch, isFetching } = useMyBookings(page)
  const cancel = useCancelBooking()
  const qc = useQueryClient()
  const [paying, setPaying] = useState<Booking | null>(null)
  const [cancelling, setCancelling] = useState<Booking | null>(null)

  const doCancel = () => {
    if (!cancelling) return
    cancel.mutate(cancelling.id, {
      onSuccess: () => { toast.success('Booking cancelled.'); setCancelling(null) },
      onError: (e) => {
        setCancelling(null)
        // 409: already paid, or a submitted payment is still awaiting its result. The server decides.
        toast.error(getStatus(e) === 404 ? 'This booking is no longer available.' : getErrorMessage(e))
      },
    })
  }

  return (
    <div>
      <PageHeader title="My bookings" description="Seats you hold or have booked." actions={<Button variant="outline" size="sm" onClick={() => refetch()} loading={isFetching && !isLoading}>Refresh</Button>} />
      {isError ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        : isLoading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
          : data && data.results.length === 0 ? <EmptyState title="No bookings yet" description="When you book a seat it shows up here." action={<Link to="/events" className={buttonClass()}>Browse events</Link>} />
            : (
              <div className="space-y-3">
                <InlineAlert tone="info">Payment results arrive asynchronously. After paying, use Refresh to see whether your booking is confirmed.</InlineAlert>
                {data?.results.map((b) => (
                  <BookingCard key={b.id} booking={b} onExpire={() => qc.invalidateQueries({ queryKey: ['bookings'] })}
                    actions={b.status === 'pending' ? (
                      <>
                        <Button size="sm" onClick={() => setPaying(b)}>Pay</Button>
                        <Button size="sm" variant="outline" onClick={() => setCancelling(b)}>Cancel</Button>
                      </>
                    ) : undefined} />
                ))}
              </div>
            )}
      {data && <Pagination page={page} count={data.count} pageSize={SIZE} onChange={setPage} />}
      <PaymentDialog booking={paying} onClose={() => { setPaying(null); refetch() }} />
      <ConfirmDialog open={!!cancelling} danger title="Cancel this booking?" message={cancelling ? `Seat ${cancelling.seat_label} for ${cancelling.event_title} will be released. This can't be undone.` : ''}
        confirmLabel="Cancel booking" loading={cancel.isPending} onConfirm={doCancel} onClose={() => setCancelling(null)} />
    </div>
  )
}
