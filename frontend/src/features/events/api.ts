import { api } from '@/lib/api-client'
import type { EventDetail, EventInput, EventSummary, Paginated, SeatBulkInput } from '@/types/api'

export const eventsApi = {
  list: (page = 1, pageSize = 12) =>
    api.get<Paginated<EventSummary>>('/events/', { params: { page, page_size: pageSize } }).then((r) => r.data),
  get: (id: number) => api.get<EventDetail>(`/events/${id}/`).then((r) => r.data),
  create: (b: EventInput) => api.post<EventSummary>('/events/', b).then((r) => r.data),
  update: (id: number, b: Partial<EventInput>) => api.patch<EventSummary>(`/events/${id}/`, b).then((r) => r.data),
  remove: (id: number) => api.delete(`/events/${id}/`).then(() => undefined),
  createSeats: (id: number, b: SeatBulkInput) => api.post<{ created: number }>(`/events/${id}/seats/`, b).then((r) => r.data),
}
