import { beforeEach, describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EventDetailPage, EventsPage } from './pages'
import { attendee, mock, renderAt, resetAuth } from '@/test/utils'

const ev = (id: number) => ({ id, title: `Event ${id}`, description: '', venue: 'Hall', starts_at: '2099-01-01T18:00:00Z' })
const detail = {
  ...ev(7), description: 'A great night', seats: [
    { id: 1, label: 'A1', price: '25.00', is_available: true },
    { id: 2, label: 'A2', price: '25.00', is_available: false },
    { id: 3, label: 'B1', price: '30.00', is_available: true },
  ],
}

beforeEach(() => resetAuth())

describe('events list', () => {
  it('shows a loading skeleton, then events', async () => {
    mock.onGet('/events/').reply(200, { count: 2, next: null, previous: null, results: [ev(1), ev(2)] })
    renderAt(<EventsPage />, { path: '/events', route: '/events' })
    expect(await screen.findByText('Event 1')).toBeInTheDocument()
    expect(screen.getByText('Event 2')).toBeInTheDocument()
  })
  it('shows an empty state', async () => {
    mock.onGet('/events/').reply(200, { count: 0, next: null, previous: null, results: [] })
    renderAt(<EventsPage />, { path: '/events', route: '/events' })
    expect(await screen.findByText('No upcoming events')).toBeInTheDocument()
  })
  it('shows an error with retry', async () => {
    mock.onGet('/events/').replyOnce(500).onGet('/events/').reply(200, { count: 1, next: null, previous: null, results: [ev(1)] })
    renderAt(<EventsPage />, { path: '/events', route: '/events' })
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Event 1')).toBeInTheDocument()
  })
  it('paginates with page and page_size only', async () => {
    mock.onGet('/events/').reply((c) => [200, { count: 30, next: 'x', previous: null, results: [ev(c.params.page)] }])
    renderAt(<EventsPage />, { path: '/events', route: '/events' })
    expect(await screen.findByText('Event 1')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Next/ }))
    expect(await screen.findByText('Event 2')).toBeInTheDocument()
    expect(mock.history.get.at(-1)?.params).toEqual({ page: 2, page_size: 12 })
  })
})

describe('event detail and booking', () => {
  it('renders seat availability from the API', async () => {
    mock.onGet('/events/7/').reply(200, detail)
    renderAt(<EventDetailPage />, { path: '/events/:id', route: '/events/7' })
    const map = await screen.findByRole('group', { name: 'Seat map' })
    expect(within(map).getByRole('button', { name: /Seat A1.*available/ })).toBeEnabled()
    expect(within(map).getByRole('button', { name: /Seat A2.*taken/ })).toBeDisabled()
    expect(screen.getByText(/2 of 3 seats available/)).toBeInTheDocument()
  })

  it('books a seat and does not mark it booked optimistically', async () => {
    resetAuth(attendee)
    mock.onGet('/events/7/').reply(200, detail)
    mock.onPost('/events/seats/1/book/').reply(201, { id: 50, seat: 1, seat_label: 'A1', event_title: 'Event 7', status: 'pending', hold_expires_at: '2099-01-01T00:10:00Z', created_at: '2099-01-01T00:00:00Z' })
    renderAt(<EventDetailPage />, { path: '/events/:id', route: '/events/7' })
    await userEvent.click(await screen.findByRole('button', { name: /Seat A1/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Book this seat' }))
    await waitFor(() => expect(mock.history.post).toHaveLength(1))
    expect(mock.history.post[0].data).toBeUndefined()
  })

  it('shows the server message and refreshes on a 409 seat conflict', async () => {
    resetAuth(attendee)
    mock.onGet('/events/7/').reply(200, detail)
    mock.onPost('/events/seats/1/book/').reply(409, { detail: 'Seat is not available.' })
    renderAt(<EventDetailPage />, { path: '/events/:id', route: '/events/7' })
    await userEvent.click(await screen.findByRole('button', { name: /Seat A1/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Book this seat' }))
    expect(await screen.findByText('Seat is not available.')).toBeInTheDocument()
    await waitFor(() => expect(mock.history.get.filter((r) => r.url === '/events/7/').length).toBeGreaterThan(1))
  })

  it('shows the server message when the 4-seat cap is hit', async () => {
    resetAuth(attendee)
    mock.onGet('/events/7/').reply(200, detail)
    mock.onPost('/events/seats/1/book/').reply(409, { detail: 'You can hold at most 4 seats per event.' })
    renderAt(<EventDetailPage />, { path: '/events/:id', route: '/events/7' })
    await userEvent.click(await screen.findByRole('button', { name: /Seat A1/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Book this seat' }))
    expect(await screen.findByText('You can hold at most 4 seats per event.')).toBeInTheDocument()
  })

  it('sends signed-out users to sign in instead of booking', async () => {
    mock.onGet('/events/7/').reply(200, detail)
    renderAt(<EventDetailPage />, { path: '/events/:id', route: '/events/7' })
    await userEvent.click(await screen.findByRole('button', { name: /Seat A1/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Sign in to book' }))
    expect(await screen.findByText('other page')).toBeInTheDocument()
    expect(mock.history.post).toHaveLength(0)
  })
})
