import { authApi } from './api'
import { refreshAccessToken } from '@/lib/api-client'
import { refreshStorage, useAuthStore } from '@/stores/auth'

/** Restores a session for this tab from the refresh token, if one exists. */
export async function bootstrapSession() {
  const s = useAuthStore.getState()
  if (!refreshStorage.get()) return s.setAnonymous()
  try {
    await refreshAccessToken()
    s.setUser(await authApi.me())
  } catch {
    s.clear()
  }
}
