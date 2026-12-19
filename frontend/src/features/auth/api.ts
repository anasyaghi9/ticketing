import { api } from '@/lib/api-client'
import type { RegisterInput, TokenPair, User } from '@/types/api'

export const authApi = {
  login: (username: string, password: string) => api.post<TokenPair>('/auth/login/', { username, password }).then((r) => r.data),
  register: (b: RegisterInput) => api.post('/auth/register/', b).then((r) => r.data),
  me: () => api.get<User>('/auth/me/').then((r) => r.data),
}
