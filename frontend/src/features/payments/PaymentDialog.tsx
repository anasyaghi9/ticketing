import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { ShieldAlert, Loader2 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { InlineAlert } from '@/components/feedback/States'
import { BookingSummary } from '@/components/shared/BookingCard'
import { useStartPayment, useSubmitPayment } from './hooks'
import { getErrorMessage } from '@/lib/errors'
import { formatPrice } from '@/utils/format'
import { useT } from '@/i18n'
import type { Booking, Payment } from '@/types/api'

const schema = z.object({
  card: z.string().transform((v) => v.replace(/[\s-]/g, '')).pipe(z.string().regex(/^\d{13,19}$/, 'Enter 13 to 19 digits.')),
})
type Form = z.input<typeof schema>

export function PaymentDialog({ booking, onClose }: { booking: Booking | null; onClose: () => void }) {
  const { t } = useT()
  const start = useStartPayment()
  const submit = useSubmitPayment()
  const [payment, setPayment] = useState<Payment | null>(null)
  const [accepted, setAccepted] = useState(false)
  const startedFor = useRef<number | null>(null)
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (!booking) { startedFor.current = null; setPayment(null); setAccepted(false); reset(); return }
    if (startedFor.current === booking.id) return
    startedFor.current = booking.id
    start.mutate(booking.id, { onSuccess: setPayment })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking])

  const onSubmit = handleSubmit((v) => {
    if (!payment) return
    submit.mutate({ reference: payment.reference, cardNumber: schema.parse(v).card }, {
      onSuccess: () => { reset(); setAccepted(true) }, // clear the card field immediately; the number is never kept
      onError: () => reset(),
    })
  })

  return (
    <Modal open={!!booking} onClose={onClose} title={accepted ? t('Payment is processing') : t('Pay for your seat')}>
      {booking && (
        <div className="space-y-4">
          <BookingSummary eventTitle={booking.event_title} seatLabel={booking.seat_label} price={payment ? formatPrice(payment.amount) : undefined} expiresAt={accepted ? null : booking.hold_expires_at} />
          {accepted ? (
            <>
              <InlineAlert tone="info">
                {t('Your payment was accepted for processing. This is not a confirmation yet. The result arrives asynchronously, so check My bookings in a moment. If the card is declined, your hold stays active until it expires.')}
              </InlineAlert>
              <Button className="w-full" onClick={onClose}>{t('Back to my bookings')}</Button>
            </>
          ) : (
            <>
              <div className="flex gap-3 rounded-[10px] border border-warning/40 bg-warning/10 p-3 text-sm text-[#7a5206]">
                <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
                <p><strong>{t('Demo payment only.')}</strong> {t('This is a simulated gateway. Do not enter a real card. Use the test number 4242 4242 4242 4242 to succeed; any other number is declined.')}</p>
              </div>
              {start.isPending && <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" aria-hidden />{t('Preparing payment…')}</p>}
              {start.isError && <InlineAlert>{getErrorMessage(start.error)}</InlineAlert>}
              {submit.isError && <InlineAlert>{getErrorMessage(submit.error)}</InlineAlert>}
              {payment && (
                <form onSubmit={onSubmit} className="space-y-4" noValidate>
                  <Input label="Test card number" dir="ltr" inputMode="numeric" autoComplete="off" placeholder="4242 4242 4242 4242" error={errors.card?.message} {...register('card')} />
                  <Button type="submit" className="w-full" loading={submit.isPending}>{t('Pay {amount}', { amount: formatPrice(payment.amount) })}</Button>
                </form>
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  )
}
