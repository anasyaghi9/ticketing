import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { bookingsApi } from './api'
import { eventKeys } from '../events/hooks'

export const bookingKeys = { mine: (p: number) => ['bookings', 'mine', p] as const }

export const useMyBookings = (page: number) =>
  useQuery({ queryKey: bookingKeys.mine(page), queryFn: () => bookingsApi.mine(page), placeholderData: (p) => p, staleTime: 0 })

export function useBookSeat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (seatId: number) => bookingsApi.book(seatId),
    // Success or conflict, the backend is the truth: refetch rather than assume.
    onSettled: () => { qc.invalidateQueries({ queryKey: eventKeys.all }); qc.invalidateQueries({ queryKey: ['bookings'] }) },
  })
}

export function useCancelBooking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => bookingsApi.cancel(id),
    onSettled: () => { qc.invalidateQueries({ queryKey: ['bookings'] }); qc.invalidateQueries({ queryKey: eventKeys.all }) },
  })
}
