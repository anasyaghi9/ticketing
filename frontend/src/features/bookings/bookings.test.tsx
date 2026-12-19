import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest'
import { act, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BookingsPage } from './pages'
import { useRemaining } from '@/components/shared/Countdown'
import { ToastViewport } from '@/components/feedback/Toast'
import { attendee, mock, renderAt, resetAuth } from '@/test/utils'

const booking = (over = {}) => ({ id: 9, seat: 1, seat_label: 'A1', event_title: 'Gala', status: 'pending', hold_expires_at: new Date(Date.now() + 5 * 60000).toISOString(), created_at: '2099-01-01T00:00:00Z', ...over })
const list = (...b: object[]) => ({ count: b.length, next: null, previous: null, results: b })
const page = () => renderAt(<><BookingsPage /><ToastViewport /></>, { path: '/bookings', route: '/bookings' })

beforeEach(() => resetAuth(attendee))

describe('my bookings', () => {
  it('shows pay and cancel only for pending bookings', async () => {
    mock.onGet('/events/my-bookings/').reply(200, list(booking(), booking({ id: 10, status: 'confirmed', seat_label: 'B2' })))
    page()
    expect(await screen.findByText('Awaiting payment')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Pay' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Cancel' })).toHaveLength(1)
    expect(screen.getByText('Confirmed')).toBeInTheDocument()
  })

  it('cancels an unpaid booking', async () => {
    mock.onGet('/events/my-bookings/').reply(200, list(booking()))
    mock.onPost('/events/bookings/9/cancel/').reply(200, booking({ status: 'cancelled' }))
    page()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel booking' }))
    await waitFor(() => expect(mock.history.post.some((r) => r.url === '/events/bookings/9/cancel/')).toBe(true))
    expect(await screen.findByText('Booking cancelled.')).toBeInTheDocument()
  })

  it.each([
    ['a paid booking', 'Paid bookings cannot be cancelled.'],
    ['a payment still in progress', 'A payment is being processed for this booking.'],
  ])('shows the server message when cancelling %s returns 409', async (_n, detail) => {
    mock.onGet('/events/my-bookings/').reply(200, list(booking()))
    mock.onPost('/events/bookings/9/cancel/').reply(409, { detail })
    page()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel booking' }))
    expect(await screen.findByText(detail)).toBeInTheDocument()
  })

  it('shows an empty state', async () => {
    mock.onGet('/events/my-bookings/').reply(200, list())
    page()
    expect(await screen.findByText('No bookings yet')).toBeInTheDocument()
  })
})

describe('hold countdown', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('counts down to the server expiry and stops at zero without extending it', () => {
    const expires = new Date(Date.now() + 3000).toISOString()
    const { result } = renderHook(() => useRemaining(expires))
    expect(result.current).toBeGreaterThan(2000)
    act(() => { vi.advanceTimersByTime(2000) })
    expect(result.current).toBeLessThanOrEqual(1000)
    act(() => { vi.advanceTimersByTime(10000) })
    expect(result.current).toBe(0)
  })

  it('is zero for an already-past expiry', () => {
    const { result } = renderHook(() => useRemaining(new Date(Date.now() - 1000).toISOString()))
    expect(result.current).toBe(0)
  })
})
