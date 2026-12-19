export type Role = 'attendee' | 'organizer'
export interface User { id: number; username: string; email: string; role: Role }
export interface TokenPair { access: string; refresh: string }
export interface RegisterInput { username: string; email: string; password: string }

export interface Paginated<T> { count: number; next: string | null; previous: string | null; results: T[] }

export interface EventSummary { id: number; title: string; description: string; venue: string; starts_at: string }
export interface Seat { id: number; label: string; price: string; is_available: boolean }
export interface EventDetail extends EventSummary { seats: Seat[] }
export interface EventInput { title: string; description?: string; venue: string; starts_at: string }
export interface SeatBulkInput { rows: string[]; per_row: number; price: string }

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'expired'
export interface Booking {
  id: number
  seat: number
  seat_label: string
  event_title: string
  status: BookingStatus
  hold_expires_at: string | null
  created_at: string
}

export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'refund_required'
export interface Payment { id: number; booking: number; amount: string; status: PaymentStatus; reference: string; created_at: string }
