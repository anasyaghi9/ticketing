import { useMutation, useQueryClient } from '@tanstack/react-query'
import { paymentsApi } from './api'

export const useStartPayment = () => useMutation({ mutationFn: (bookingId: number) => paymentsApi.start(bookingId) })

/** Resolves with the 202 body only. That means "accepted for processing", never "paid". */
export function useSubmitPayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { reference: string; cardNumber: string }) => paymentsApi.pay(v.reference, v.cardNumber),
    onSettled: () => qc.invalidateQueries({ queryKey: ['bookings'] }),
  })
}
