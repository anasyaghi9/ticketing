import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { eventsApi } from './api'
import type { EventInput, SeatBulkInput } from '@/types/api'

export const eventKeys = { all: ['events'] as const, list: (p: number, s: number) => ['events', 'list', p, s] as const, detail: (id: number) => ['events', 'detail', id] as const }

export const useEvents = (page: number, pageSize = 12) =>
  useQuery({ queryKey: eventKeys.list(page, pageSize), queryFn: () => eventsApi.list(page, pageSize), placeholderData: (p) => p })

export const useEvent = (id: number) =>
  useQuery({ queryKey: eventKeys.detail(id), queryFn: () => eventsApi.get(id), enabled: Number.isFinite(id), staleTime: 0 })

export function useEventMutations() {
  const qc = useQueryClient()
  const inv = () => qc.invalidateQueries({ queryKey: eventKeys.all })
  return {
    create: useMutation({ mutationFn: (b: EventInput) => eventsApi.create(b), onSuccess: inv }),
    update: useMutation({ mutationFn: (v: { id: number; body: Partial<EventInput> }) => eventsApi.update(v.id, v.body), onSuccess: inv }),
    remove: useMutation({ mutationFn: (id: number) => eventsApi.remove(id), onSuccess: inv }),
    createSeats: useMutation({ mutationFn: (v: { id: number; body: SeatBulkInput }) => eventsApi.createSeats(v.id, v.body), onSuccess: inv }),
  }
}
