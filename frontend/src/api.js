const BASE = import.meta.env.VITE_API_BASE || ''

const store = {
  get access() { return localStorage.getItem('access') },
  get refresh() { return localStorage.getItem('refresh') },
  set(a, r) { localStorage.setItem('access', a); if (r) localStorage.setItem('refresh', r) },
  clear() { localStorage.removeItem('access'); localStorage.removeItem('refresh') },
}
export const tokens = store

export class ApiError extends Error {
  constructor(status, data) {
    super(extractMessage(data) || `خطأ ${status}`)
    this.status = status
    this.data = data
  }
}

function extractMessage(d) {
  if (!d) return ''
  if (typeof d === 'string') return d
  if (d.detail) return d.detail
  return Object.entries(d)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`)
    .join(' | ')
}

let refreshing = null
async function refreshAccess() {
  if (!store.refresh) throw new ApiError(401, { detail: 'انتهت الجلسة' })
  refreshing ??= fetch(`${BASE}/api/auth/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh: store.refresh }),
  })
    .then(async (r) => {
      if (!r.ok) throw new ApiError(r.status, await r.json().catch(() => null))
      const d = await r.json()
      store.set(d.access, d.refresh)
      return d.access
    })
    .finally(() => { refreshing = null })
  return refreshing
}

export async function api(path, { method = 'GET', body, auth = true } = {}, retry = true) {
  const headers = { 'Content-Type': 'application/json' }
  if (auth && store.access) headers.Authorization = `Bearer ${store.access}`
  const res = await fetch(`${BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
  if (res.status === 401 && auth && retry && store.refresh) {
    try { await refreshAccess() } catch (e) { store.clear(); window.dispatchEvent(new Event('auth:logout')); throw e }
    return api(path, { method, body, auth }, false)
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}

export const Auth = {
  login: (username, password) => api('/api/auth/login/', { method: 'POST', body: { username, password }, auth: false }),
  register: (b) => api('/api/auth/register/', { method: 'POST', body: b, auth: false }),
  me: () => api('/api/auth/me/'),
}
export const Events = {
  list: (page = 1) => api(`/api/events/?page=${page}`, { auth: false }),
  get: (id) => api(`/api/events/${id}/`, { auth: false }),
  create: (b) => api('/api/events/', { method: 'POST', body: b }),
  update: (id, b) => api(`/api/events/${id}/`, { method: 'PATCH', body: b }),
  remove: (id) => api(`/api/events/${id}/`, { method: 'DELETE' }),
  addSeats: (id, b) => api(`/api/events/${id}/seats/`, { method: 'POST', body: b }),
}
export const Bookings = {
  book: (seatId) => api(`/api/events/seats/${seatId}/book/`, { method: 'POST' }),
  cancel: (id) => api(`/api/events/bookings/${id}/cancel/`, { method: 'POST' }),
  mine: (page = 1) => api(`/api/events/my-bookings/?page=${page}&page_size=50`),
}
export const Payments = {
  start: (booking_id) => api('/api/payments/', { method: 'POST', body: { booking_id } }),
  pay: (reference, card_number) => api(`/api/payments/${reference}/pay/`, { method: 'POST', body: { card_number } }),
}
