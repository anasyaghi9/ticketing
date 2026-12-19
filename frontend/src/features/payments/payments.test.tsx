import { beforeEach, describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PaymentDialog } from './PaymentDialog'
import { attendee, mock, renderAt, resetAuth } from '@/test/utils'
import type { Booking } from '@/types/api'

const booking: Booking = { id: 9, seat: 1, seat_label: 'A1', event_title: 'Gala', status: 'pending', hold_expires_at: new Date(Date.now() + 5 * 60000).toISOString(), created_at: '2099-01-01T00:00:00Z' }
const payment = { id: 3, booking: 9, amount: '25.00', status: 'pending', reference: '11111111-1111-4111-8111-111111111111', created_at: '2099-01-01T00:00:00Z' }
const open = () => renderAt(<PaymentDialog booking={booking} onClose={() => {}} />)

beforeEach(() => resetAuth(attendee))

describe('payment flow', () => {
  it('starts a payment, warns that it is a demo, and never calls the webhook', async () => {
    mock.onPost('/payments/').reply(201, payment)
    open()
    expect(await screen.findByLabelText('Test card number')).toBeInTheDocument()
    expect(screen.getByText(/Demo payment only/)).toBeInTheDocument()
    expect(screen.getByText(/Do not enter a real card/)).toBeInTheDocument()
    expect(mock.history.post.map((r) => r.url)).toEqual(['/payments/'])
    expect(mock.history.post[0].data).toBe(JSON.stringify({ booking_id: 9 }))
    expect(mock.history.post.some((r) => r.url?.includes('webhook'))).toBe(false)
  })

  it('rejects card numbers that are not 13 to 19 digits', async () => {
    mock.onPost('/payments/').reply(201, payment)
    open()
    await userEvent.type(await screen.findByLabelText('Test card number'), '1234')
    await userEvent.click(screen.getByRole('button', { name: /^Pay/ }))
    expect(await screen.findByText('Enter 13 to 19 digits.')).toBeInTheDocument()
    expect(mock.history.post).toHaveLength(1)
  })

  it('on 202 shows "processing" and never claims success', async () => {
    mock.onPost('/payments/').reply(201, payment)
    mock.onPost(`/payments/${payment.reference}/pay/`).reply(202, { status: 'processing' })
    open()
    await userEvent.type(await screen.findByLabelText('Test card number'), '4242 4242 4242 4242')
    await userEvent.click(screen.getByRole('button', { name: /^Pay/ }))
    expect(await screen.findByText(/accepted for processing/)).toBeInTheDocument()
    expect(screen.getByText(/not a confirmation yet/)).toBeInTheDocument()
    expect(screen.queryByText(/successful/i)).not.toBeInTheDocument()
    const sent = mock.history.post.find((r) => r.url?.endsWith('/pay/'))
    expect(JSON.parse(sent!.data)).toEqual({ card_number: '4242424242424242' })
  })

  it('shows the server error when payment cannot be submitted (409)', async () => {
    mock.onPost('/payments/').reply(201, payment)
    mock.onPost(`/payments/${payment.reference}/pay/`).reply(409, { detail: 'Payment already submitted.' })
    open()
    await userEvent.type(await screen.findByLabelText('Test card number'), '4242424242424242')
    await userEvent.click(screen.getByRole('button', { name: /^Pay/ }))
    expect(await screen.findByText('Payment already submitted.')).toBeInTheDocument()
    await waitFor(() => expect((screen.getByLabelText('Test card number') as HTMLInputElement).value).toBe(''))
  })

  it('shows an error if the booking can no longer be paid', async () => {
    mock.onPost('/payments/').reply(409, { detail: 'Booking cannot be paid.' })
    open()
    expect(await screen.findByText('Booking cannot be paid.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Test card number')).not.toBeInTheDocument()
  })
})
