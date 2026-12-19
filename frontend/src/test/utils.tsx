import { render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import MockAdapter from 'axios-mock-adapter'
import { api } from '@/lib/api-client'
import { useAuthStore } from '@/stores/auth'
import type { User } from '@/types/api'

export const mock = new MockAdapter(api)

export function resetAuth(user: User | null = null) {
  mock.reset()
  sessionStorage.clear()
  useAuthStore.setState({ status: user ? 'authenticated' : 'anonymous', user, accessToken: user ? 'tok' : null })
}

export const attendee: User = { id: 1, username: 'ann', email: 'ann@example.com', role: 'attendee' }
export const organizer: User = { id: 2, username: 'omar', email: 'omar@example.com', role: 'organizer' }

export function renderAt(ui: React.ReactNode, { path = '/', route = '/' }: { path?: string; route?: string } = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={ui} />
          <Route path="*" element={<div>other page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
