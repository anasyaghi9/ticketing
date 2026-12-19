import { cn } from './cn'
import { useT } from '@/i18n'
import type { BookingStatus, PaymentStatus } from '@/types/api'

const tones = {
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/15 text-[#8a5d08]',
  danger: 'bg-danger/10 text-danger',
  neutral: 'bg-neutral/10 text-neutral',
  info: 'bg-blue-500/10 text-blue-700',
}
export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof tones; children: React.ReactNode }) {
  return <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone])}>{children}</span>
}

const booking: Record<BookingStatus, [string, keyof typeof tones]> = {
  pending: ['Awaiting payment', 'warning'],
  confirmed: ['Confirmed', 'success'],
  cancelled: ['Cancelled', 'neutral'],
  expired: ['Expired', 'neutral'],
}
export function StatusBadge({ status }: { status: BookingStatus }) {
  const { t } = useT()
  return <Badge tone={booking[status][1]}>{t(booking[status][0])}</Badge>
}

const payment: Record<PaymentStatus, [string, keyof typeof tones]> = {
  pending: ['Processing', 'warning'], succeeded: ['Succeeded', 'success'], failed: ['Failed', 'danger'], refund_required: ['Refund required', 'danger'],
}
export function PaymentBadge({ status }: { status: PaymentStatus }) {
  const { t } = useT()
  return <Badge tone={payment[status][1]}>{t(payment[status][0])}</Badge>
}
