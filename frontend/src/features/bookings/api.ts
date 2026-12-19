import { api } from '@/lib/api-client'
import type { Booking, Paginated } from '@/types/api'

export const bookingsApi = {
  book: (seatId: number) => api.post<Booking>(`/events/seats/${seatId}/book/`).then((r) => r.data),
  mine: (page = 1, pageSize = 20) =>
    api.get<Paginated<Booking>>('/events/my-bookings/', { params: { page, page_size: pageSize } }).then((r) => r.data),
  cancel: (id: number) => api.post<Booking>(`/events/bookings/${id}/cancel/`).then((r) => r.data),
}
