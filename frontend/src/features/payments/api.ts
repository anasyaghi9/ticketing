import { api } from '@/lib/api-client'
import type { Payment } from '@/types/api'

// The webhook endpoint (/payments/webhook/) is gateway-to-backend only and is deliberately NOT wrapped here.
export const paymentsApi = {
  start: (bookingId: number) => api.post<Payment>('/payments/', { booking_id: bookingId }).then((r) => r.data),
  pay: (reference: string, cardNumber: string) =>
    api.post<{ status: string }>(`/payments/${reference}/pay/`, { card_number: cardNumber }).then((r) => r.data),
}
