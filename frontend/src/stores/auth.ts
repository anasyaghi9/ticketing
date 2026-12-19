import { create } from 'zustand'
import type { User } from '@/types/api'

/**
 * Session state. The access token lives only in memory.
 * The refresh token is kept in sessionStorage (tab-scoped, cleared when the tab closes), never localStorage.
 * This is not XSS-proof; the proper fix is an HttpOnly cookie issued by the backend (see BACKEND_GAPS.md).
 */
const REFRESH_KEY = 'tkt.refresh'

export const refreshStorage = {
  get: () => { try { return sessionStorage.getItem(REFRESH_KEY) } catch { return null } },
  set: (v: string) => { try { sessionStorage.setItem(REFRESH_KEY, v) } catch { /* storage unavailable */ } },
  clear: () => { try { sessionStorage.removeItem(REFRESH_KEY) } catch { /* storage unavailable */ } },
}

export type AuthStatus = 'booting' | 'authenticated' | 'anonymous'

interface AuthState {
  status: AuthStatus
  accessToken: string | null
  user: User | null
  setSession: (access: string, refresh?: string) => void
  setUser: (user: User) => void
  clear: () => void
  setAnonymous: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'booting',
  accessToken: null,
  user: null,
  setSession: (access, refresh) => {
    if (refresh) refreshStorage.set(refresh)
    set({ accessToken: access })
  },
  setUser: (user) => set({ user, status: 'authenticated' }),
  clear: () => { refreshStorage.clear(); set({ accessToken: null, user: null, status: 'anonymous' }) },
  setAnonymous: () => set({ status: 'anonymous' }),
}))
