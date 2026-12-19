// PREVIEW ONLY. Compiled in solely when VITE_PREVIEW=1 (used to share a clickable demo without a backend).
// The production build never imports this file.
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { api } from '@/lib/api-client'
import type { Booking, EventDetail, Seat, User } from '@/types/api'

const day = 86400000
const mk = (rows: string[], n: number, price: string, taken: string[]): Seat[] =>
  rows.flatMap((r, ri) => Array.from({ length: n }, (_, i) => ({ id: (ri + 1) * 1000 + i + 1, label: `${r}${i + 1}`, price, is_available: !taken.includes(`${r}${i + 1}`) })))
const iso = (d: number) => new Date(Date.now() + d * day).toISOString()

const events: EventDetail[] = [
  { id: 1, title: 'Symphony Under the Stars', description: 'An open-air night with the city orchestra.', venue: 'Riverside Amphitheatre', starts_at: iso(9), seats: mk(['A', 'B', 'C', 'D', 'E'], 12, '120.00', ['A3', 'A4', 'B7', 'C1', 'C9', 'D5', 'D6', 'E2', 'E11']) },
  { id: 2, title: 'Dev Summit 2027', description: 'Two days of talks and workshops for builders.', venue: 'Convention Center', starts_at: iso(23), seats: mk(['A', 'B', 'C'], 10, '75.00', ['A1', 'B4']) },
  { id: 3, title: 'Derby: Blue vs Gold', description: '', venue: 'National Stadium', starts_at: iso(38), seats: mk(['A', 'B'], 8, '30.00', []) },
]
let user: User | null = null
let nextId = 100
const bookings: Booking[] = []
const payments = new Map<string, { bookingId: number; amount: string; submitted: boolean }>()

class Fail extends Error { constructor(public status: number, public data: unknown) { super('fail') } }
const page = <T,>(arr: T[], cfg: InternalAxiosRequestConfig) => {
  const size = Number(cfg.params?.page_size ?? 20), p = Number(cfg.params?.page ?? 1)
  return { count: arr.length, next: p * size < arr.length ? 'x' : null, previous: p > 1 ? 'x' : null, results: arr.slice((p - 1) * size, p * size) }
}
const summary = ({ seats: _s, ...e }: EventDetail) => e
void 0

function route(cfg: InternalAxiosRequestConfig): [number, unknown] {
  const m = (cfg.method ?? 'get').toUpperCase(), url = cfg.url ?? ''
  const body = cfg.data ? JSON.parse(cfg.data) : {}
  const authed = () => { if (!user) throw new Fail(401, { detail: 'Authentication credentials were not provided.' }); return user }
  let x: RegExpMatchArray | null
  if (url === '/auth/login/') {
    if (!body.username || !body.password) throw new Fail(401, { detail: 'No active account found.' })
    user = { id: 1, username: body.username, email: `${body.username}@example.com`, role: body.username.toLowerCase().startsWith('org') ? 'organizer' : 'attendee' }
    return [200, { access: 'preview', refresh: 'preview' }]
  }
  if (url === '/auth/register/') return [201, { id: 2, username: body.username, email: body.email }]
  if (url === '/auth/me/') return [200, authed()]
  if (url === '/events/' && m === 'GET') return [200, page(events.map(summary), cfg)]
  if (url === '/events/' && m === 'POST') {
    if (authed().role !== 'organizer') throw new Fail(403, { detail: 'You do not have permission to perform this action.' })
    const e: EventDetail = { id: nextId++, description: '', ...body, seats: [] }; events.push(e); return [201, summary(e)]
  }
  if (url === '/events/my-bookings/') { authed(); return [200, page([...bookings].reverse(), cfg)] }
  if ((x = url.match(/^\/events\/seats\/(\d+)\/book\/$/))) {
    authed()
    const seat = events.flatMap((e) => e.seats.map((s) => ({ e, s }))).find((o) => o.s.id === Number(x![1]))
    if (!seat) throw new Fail(404, { detail: 'Seat not found.' })
    if (!seat.s.is_available) throw new Fail(409, { detail: 'Seat is not available.' })
    const held = bookings.filter((b) => b.status === 'pending' && events.find((e) => e.seats.some((s) => s.id === b.seat))?.id === seat.e.id).length
    if (held >= 4) throw new Fail(409, { detail: 'You can hold at most 4 seats per event.' })
    seat.s.is_available = false
    const b: Booking = { id: nextId++, seat: seat.s.id, seat_label: seat.s.label, event_title: seat.e.title, status: 'pending', hold_expires_at: new Date(Date.now() + 600000).toISOString(), created_at: new Date().toISOString() }
    bookings.push(b); return [201, b]
  }
  if ((x = url.match(/^\/events\/bookings\/(\d+)\/cancel\/$/))) {
    authed(); const b = bookings.find((o) => o.id === Number(x![1]))
    if (!b) throw new Fail(404, { detail: 'Booking not found.' })
    if (b.status === 'confirmed') throw new Fail(409, { detail: 'Paid bookings cannot be cancelled.' })
    if ([...payments.values()].some((p) => p.bookingId === b.id && p.submitted)) throw new Fail(409, { detail: 'A payment for this booking is still being processed.' })
    b.status = 'cancelled'; events.forEach((e) => e.seats.forEach((s) => { if (s.id === b.seat) s.is_available = true })); return [200, b]
  }
  if ((x = url.match(/^\/events\/(\d+)\/seats\/$/)) && m === 'POST') {
    authed(); const e = events.find((o) => o.id === Number(x![1]))!
    const start = e.seats.length; let n = 0
    for (const r of body.rows as string[]) for (let i = 1; i <= body.per_row; i++) { e.seats.push({ id: nextId++, label: `${r.toUpperCase()}${i}`, price: body.price, is_available: true }); n++ }
    void start; return [201, { created: n }]
  }
  if ((x = url.match(/^\/events\/(\d+)\/$/))) {
    const e = events.find((o) => o.id === Number(x![1])); if (!e) throw new Fail(404, { detail: 'Not found.' })
    if (m === 'GET') return [200, e]
    authed(); if (m === 'PATCH') { Object.assign(e, body); return [200, summary(e)] }
    if (m === 'DELETE') throw new Fail(409, { detail: 'Event has bookings and cannot be deleted.' })
  }
  if (url === '/payments/') {
    authed(); const b = bookings.find((o) => o.id === body.booking_id)
    if (!b) throw new Fail(404, { detail: 'Booking not found.' })
    if (b.status !== 'pending') throw new Fail(409, { detail: 'Booking cannot be paid.' })
    const seat = events.flatMap((e) => e.seats).find((s) => s.id === b.seat)!
    const ref = `00000000-0000-4000-8000-${String(b.id).padStart(12, '0')}`
    payments.set(ref, { bookingId: b.id, amount: seat.price, submitted: false })
    return [201, { id: b.id, booking: b.id, amount: seat.price, status: 'pending', reference: ref, created_at: new Date().toISOString() }]
  }
  if ((x = url.match(/^\/payments\/([^/]+)\/pay\/$/))) {
    authed(); const p = payments.get(x[1]); if (!p) throw new Fail(404, { detail: 'Not found.' })
    if (p.submitted) throw new Fail(409, { detail: 'Payment already submitted.' })
    p.submitted = true
    // simulate the asynchronous gateway callback
    setTimeout(() => {
      p.submitted = false
      if (body.card_number === '4242424242424242') { const b = bookings.find((o) => o.id === p.bookingId); if (b && b.status === 'pending') b.status = 'confirmed' }
    }, 3500)
    return [202, { status: 'processing' }]
  }
  throw new Fail(404, { detail: 'Not found.' })
}

export function installPreviewApi() {
  const adapter: AxiosAdapter = async (config) => {
    await new Promise((r) => setTimeout(r, 180))
    const request = {}
    try {
      const [status, data] = route(config)
      return { data: JSON.parse(JSON.stringify(data)), status, statusText: 'OK', headers: {}, config, request }
    } catch (e) {
      if (!(e instanceof Fail)) throw e
      const response = { data: e.data, status: e.status, statusText: 'ERR', headers: {}, config, request }
      throw new AxiosError(`Request failed with status code ${e.status}`, 'ERR_BAD_REQUEST', config, request, response)
    }
  }
  api.defaults.adapter = adapter
}
