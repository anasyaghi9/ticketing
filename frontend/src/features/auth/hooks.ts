import { useMutation, useQueryClient } from '@tanstack/react-query'
import { authApi } from './api'
import { useAuthStore } from '@/stores/auth'
import type { RegisterInput } from '@/types/api'

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: { username: string; password: string }) => {
      const t = await authApi.login(v.username, v.password)
      useAuthStore.getState().setSession(t.access, t.refresh)
      const me = await authApi.me()
      useAuthStore.getState().setUser(me)
      return me
    },
    onSuccess: () => qc.invalidateQueries(),
  })
}

export function useRegister() {
  const login = useLogin()
  return useMutation({
    mutationFn: async (v: RegisterInput) => {
      await authApi.register(v)
      return login.mutateAsync({ username: v.username, password: v.password })
    },
  })
}

export function useLogout() {
  const qc = useQueryClient()
  // No logout/revocation endpoint exists: this clears the client session only.
  return () => { useAuthStore.getState().clear(); qc.clear() }
}
