import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { refreshStorage, useAuthStore } from '@/stores/auth'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api'

export const api = axios.create({ baseURL: API_BASE_URL, timeout: 15000, headers: { 'Content-Type': 'application/json' } })
// Separate instance without interceptors, used only for the refresh call.
export const bare = axios.create({ baseURL: API_BASE_URL, timeout: 15000 })

const NO_REFRESH = ['/auth/login/', '/auth/refresh/', '/auth/register/']
type Retryable = InternalAxiosRequestConfig & { _retried?: boolean }

let inflight: Promise<string> | null = null

/** Single-flight: simultaneous 401s share one refresh request. */
export function refreshAccessToken(): Promise<string> {
  const refresh = refreshStorage.get()
  if (!refresh) return Promise.reject(new Error('No refresh token'))
  inflight ??= bare
    .post<{ access: string; refresh?: string }>('/auth/refresh/', { refresh })
    .then((r) => {
      useAuthStore.getState().setSession(r.data.access, r.data.refresh)
      return r.data.access
    })
    .finally(() => { inflight = null })
  return inflight
}

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  return config
})

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const cfg = error.config as Retryable | undefined
    const url = cfg?.url ?? ''
    if (error.response?.status !== 401 || !cfg || cfg._retried || NO_REFRESH.some((p) => url.includes(p))) {
      return Promise.reject(error)
    }
    cfg._retried = true // each original request is retried once only
    try {
      const access = await refreshAccessToken()
      cfg.headers.set('Authorization', `Bearer ${access}`)
      return api(cfg)
    } catch {
      useAuthStore.getState().clear()
      return Promise.reject(error)
    }
  },
)
