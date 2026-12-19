import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus, Armchair } from 'lucide-react'
import { useEvent, useEventMutations, useEvents } from '../events/hooks'
import { Button, buttonClass } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Card, PageHeader, SectionHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/Modal'
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '@/components/feedback/States'
import { Pagination } from '@/components/shared/Pagination'
import { toast } from '@/components/feedback/Toast'
import { getErrorMessage, getFieldErrors, getStatus } from '@/lib/errors'
import { formatDateTime } from '@/utils/format'
import { useT } from '@/i18n'

export function OrganizerHome() {
  const { t } = useT()
  const [page, setPage] = useState(1)
  const { data, isLoading, isError, error, refetch } = useEvents(page, 12)
  return (
    <div>
      <PageHeader title={t('Organizer')} description={t('Create events and add seats.')} actions={<Link to="/organizer/events/new" className={buttonClass()}><Plus className="size-4" aria-hidden />{t('New event')}</Link>} />
      <div className="mb-6"><InlineAlert tone="info">{t('The API has no "my events" endpoint, so this list shows all upcoming events. You can only edit or add seats to events you own; the server rejects anything else. Sales and attendee reporting are not available from the API yet.')}</InlineAlert></div>
      <SectionHeader title="Upcoming events" />
      {isError ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        : isLoading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}</div>
          : data && data.results.length === 0 ? <EmptyState title="No upcoming events" action={<Link to="/organizer/events/new" className={buttonClass()}>{t('Create an event')}</Link>} />
            : <div className="space-y-3">{data?.results.map((e) => (
              <Card key={e.id} className="flex flex-wrap items-center gap-4">
                <div className="min-w-0 flex-1"><h3 className="truncate text-base">{e.title}</h3><p className="text-sm text-muted">{e.venue} · {formatDateTime(e.starts_at)}</p></div>
                <Link to={`/organizer/events/${e.id}/seats`} className={buttonClass('outline', 'sm')}><Armchair className="size-4" aria-hidden />{t('Seats')}</Link>
                <Link to={`/organizer/events/${e.id}/edit`} className={buttonClass('outline', 'sm')}><Pencil className="size-4" aria-hidden />{t('Edit')}</Link>
              </Card>))}</div>}
      {data && <Pagination page={page} count={data.count} pageSize={12} onChange={setPage} />}
    </div>
  )
}

const toLocalInput = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16) }
const eventSchema = z.object({
  title: z.string().min(1, 'Title is required.').max(200, 'Too long.'),
  venue: z.string().min(1, 'Venue is required.').max(200, 'Too long.'),
  description: z.string().optional(),
  starts_at: z.string().min(1, 'Choose a start date and time.').refine((v) => new Date(v).getTime() > Date.now(), 'Event must start in the future.'),
})
type EventForm = z.infer<typeof eventSchema>

export function EventFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { t } = useT()
  const id = Number(useParams().id)
  const nav = useNavigate()
  const { data: existing, isLoading, isError, error, refetch } = useEvent(mode === 'edit' ? id : NaN)
  const m = useEventMutations()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm<EventForm>({
    resolver: zodResolver(eventSchema),
    values: existing ? { title: existing.title, venue: existing.venue, description: existing.description, starts_at: toLocalInput(existing.starts_at) } : undefined,
  })
  const active = mode === 'create' ? m.create : m.update
  const server = active.isError ? getFieldErrors(active.error) : {}
  const general = active.isError && Object.keys(server).length === 0 ? (getStatus(active.error) === 403 ? t("You don't have permission to change this event. Only its organizer can.") : getErrorMessage(active.error)) : ''

  if (mode === 'edit' && isLoading) return <Skeleton className="h-96 max-w-xl" />
  if (mode === 'edit' && (isError || !existing)) return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />

  const submit = handleSubmit((v) => {
    const body = { title: v.title, venue: v.venue, description: v.description ?? '', starts_at: new Date(v.starts_at).toISOString() }
    if (mode === 'create') m.create.mutate(body, { onSuccess: (e) => { toast.success(t('Event created. Now add its seats.')); nav(`/organizer/events/${e.id}/seats`) } })
    else m.update.mutate({ id, body }, { onSuccess: () => toast.success(t('Event updated.')) })
  })
  const del = () => m.remove.mutate(id, {
    onSuccess: () => { toast.success(t('Event deleted.')); nav('/organizer') },
    onError: (e) => { setConfirmDelete(false); toast.error(getStatus(e) === 409 ? t('This event has bookings and cannot be deleted.') : getErrorMessage(e)) },
  })

  return (
    <div className="max-w-xl">
      <PageHeader title={mode === 'create' ? t('New event') : t('Edit event')} />
      <Card className="space-y-4 p-6">
        {general && <InlineAlert>{general}</InlineAlert>}
        <form noValidate className="space-y-4" onSubmit={submit}>
          <Input label="Title" error={errors.title?.message ?? server.title} {...register('title')} />
          <Input label="Venue" error={errors.venue?.message ?? server.venue} {...register('venue')} />
          <Input label="Starts at" type="datetime-local" error={errors.starts_at?.message ?? server.starts_at} {...register('starts_at')} />
          <Textarea label="Description" error={server.description} {...register('description')} />
          <div className="flex flex-wrap gap-2"><Button type="submit" loading={active.isPending}>{mode === 'create' ? t('Create event') : t('Save changes')}</Button><Link to="/organizer" className={buttonClass('outline')}>{t('Back')}</Link></div>
        </form>
      </Card>
      {mode === 'edit' && (
        <Card className="mt-6 flex flex-wrap items-center justify-between gap-3 border-danger/30">
          <div><h3 className="text-base">{t('Delete event')}</h3><p className="text-sm text-muted">{t('Not possible once bookings exist.')}</p></div>
          <Button variant="danger" onClick={() => setConfirmDelete(true)}>{t('Delete')}</Button>
        </Card>
      )}
      <ConfirmDialog open={confirmDelete} danger title={t('Delete this event?')} message={t('The event and its seats will be removed permanently.')} confirmLabel={t('Delete event')} loading={m.remove.isPending} onConfirm={del} onClose={() => setConfirmDelete(false)} />
    </div>
  )
}

const seatsSchema = z.object({
  rows: z.string().min(1, 'Enter at least one row.').superRefine((v, ctx) => {
    const rows = parseRows(v)
    if (rows.length === 0) ctx.addIssue({ code: 'custom', message: 'Enter at least one row.' })
    else if (rows.length > 26) ctx.addIssue({ code: 'custom', message: 'At most 26 rows.' })
    else if (new Set(rows).size !== rows.length) ctx.addIssue({ code: 'custom', message: 'Rows must be unique.' })
  }),
  per_row: z.coerce.number({ error: 'Enter a number.' }).int('Whole number only.').min(1, 'At least 1.').max(100, 'At most 100.'),
  price: z.string().regex(/^\d{1,6}(\.\d{1,2})?$/, 'Use a price like 25.00.'),
}).refine((v) => parseRows(v.rows).length * Number(v.per_row) <= 1000, { path: ['per_row'], message: 'Max 1000 seats per request.' })
type SeatsForm = z.input<typeof seatsSchema>
export const parseRows = (v: string) => v.split(/[\s,]+/).map((r) => r.trim().toUpperCase()).filter(Boolean)

export function SeatsPage() {
  const { t } = useT()
  const id = Number(useParams().id)
  const { data: event, isLoading, isError, error, refetch } = useEvent(id)
  const m = useEventMutations()
  const { register, handleSubmit, formState: { errors } } = useForm<SeatsForm>({ resolver: zodResolver(seatsSchema), defaultValues: { rows: 'A, B, C', per_row: 10, price: '25.00' } })
  if (isLoading) return <Skeleton className="h-80 max-w-xl" />
  if (isError || !event) return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
  const server = m.createSeats.isError ? getFieldErrors(m.createSeats.error) : {}
  const general = m.createSeats.isError && Object.keys(server).length === 0 ? (getStatus(m.createSeats.error) === 403 ? t("You don't have permission to add seats to this event.") : getErrorMessage(m.createSeats.error)) : ''
  const submit = handleSubmit((raw) => {
    const v = seatsSchema.parse(raw)
    m.createSeats.mutate({ id, body: { rows: parseRows(v.rows), per_row: v.per_row, price: v.price } }, { onSuccess: (r) => toast.success(t('Created {n} seats.', { n: r.created })) })
  })
  return (
    <div className="max-w-xl">
      <PageHeader title={t('Add seats')} description={t('{title} · {n} seats so far', { title: event.title, n: event.seats.length })} />
      <Card className="space-y-4 p-6">
        {general && <InlineAlert>{general}</InlineAlert>}
        <form noValidate className="space-y-4" onSubmit={submit}>
          <Input label="Rows" hint="Letters separated by commas, e.g. A, B, C. Up to 26 rows." error={errors.rows?.message ?? server.rows} {...register('rows')} />
          <Input label="Seats per row" type="number" min={1} max={100} error={errors.per_row?.message ?? server.per_row} {...register('per_row')} />
          <Input label="Price" inputMode="decimal" hint="Applied to every seat in this request." error={errors.price?.message ?? server.price} {...register('price')} />
          <div className="flex flex-wrap gap-2"><Button type="submit" loading={m.createSeats.isPending}>{t('Create seats')}</Button><Link to="/organizer" className={buttonClass('outline')}>{t('Back')}</Link></div>
        </form>
      </Card>
    </div>
  )
}
