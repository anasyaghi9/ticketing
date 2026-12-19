import { beforeEach, describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EventFormPage, SeatsPage, parseRows } from './pages'
import { mock, organizer, renderAt, resetAuth } from '@/test/utils'
import { ToastViewport } from '@/components/feedback/Toast'

beforeEach(() => resetAuth(organizer))
const ev = { id: 5, title: 'Gala', description: 'x', venue: 'Hall', starts_at: '2099-06-01T18:00:00Z', seats: [] }

describe('organizer', () => {
  it('parses rows from free text', () => {
    expect(parseRows('a, b  c')).toEqual(['A', 'B', 'C'])
  })

  it('creates an event', async () => {
    mock.onPost('/events/').reply(201, { id: 5, title: 'Gala', description: '', venue: 'Hall', starts_at: '2099-06-01T18:00:00Z' })
    renderAt(<><EventFormPage mode="create" /><ToastViewport /></>, { path: '/organizer/events/new', route: '/organizer/events/new' })
    await userEvent.type(screen.getByLabelText('Title'), 'Gala')
    await userEvent.type(screen.getByLabelText('Venue'), 'Hall')
    await userEvent.type(screen.getByLabelText('Starts at'), '2099-06-01T18:00')
    await userEvent.click(screen.getByRole('button', { name: 'Create event' }))
    await waitFor(() => expect(mock.history.post).toHaveLength(1))
    expect(JSON.parse(mock.history.post[0].data)).toMatchObject({ title: 'Gala', venue: 'Hall' })
  })

  it('updates an event with PATCH', async () => {
    mock.onGet('/events/5/').reply(200, ev)
    mock.onPatch('/events/5/').reply(200, ev)
    renderAt(<EventFormPage mode="edit" />, { path: '/organizer/events/:id/edit', route: '/organizer/events/5/edit' })
    const title = await screen.findByLabelText('Title')
    await waitFor(() => expect(title).toHaveValue('Gala'))
    await userEvent.clear(title)
    await userEvent.type(title, 'Gala 2')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(mock.history.patch).toHaveLength(1))
    expect(JSON.parse(mock.history.patch[0].data).title).toBe('Gala 2')
  })

  it('explains a 403 when editing someone else\'s event', async () => {
    mock.onGet('/events/5/').reply(200, ev)
    mock.onPatch('/events/5/').reply(403, { detail: 'You do not have permission to perform this action.' })
    renderAt(<EventFormPage mode="edit" />, { path: '/organizer/events/:id/edit', route: '/organizer/events/5/edit' })
    await waitFor(() => expect(screen.getByLabelText('Title')).toHaveValue('Gala'))
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText(/Only its organizer can/)).toBeInTheDocument()
  })

  it('creates seats with the documented payload and validates limits', async () => {
    mock.onGet('/events/5/').reply(200, ev)
    mock.onPost('/events/5/seats/').reply(201, { created: 20 })
    renderAt(<SeatsPage />, { path: '/organizer/events/:id/seats', route: '/organizer/events/5/seats' })
    const rows = await screen.findByLabelText('Rows')
    await userEvent.clear(rows); await userEvent.type(rows, 'a b c d e f g h i j k')
    const per = screen.getByLabelText('Seats per row')
    await userEvent.clear(per); await userEvent.type(per, '100')
    await userEvent.click(screen.getByRole('button', { name: 'Create seats' }))
    expect(await screen.findByText('Max 1000 seats per request.')).toBeInTheDocument()
    expect(mock.history.post).toHaveLength(0)
    await userEvent.clear(rows); await userEvent.type(rows, 'a, b')
    await userEvent.clear(per); await userEvent.type(per, '10')
    await userEvent.click(screen.getByRole('button', { name: 'Create seats' }))
    await waitFor(() => expect(mock.history.post).toHaveLength(1))
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ rows: ['A', 'B'], per_row: 10, price: '25.00' })
  })
})
