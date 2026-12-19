import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth'
import type { Role } from '@/types/api'
import { Skeleton } from '@/components/feedback/States'

const Booting = () => <div className="mx-auto max-w-3xl space-y-4 p-10"><Skeleton className="h-8 w-1/3" /><Skeleton className="h-40" /></div>

export function RequireAuth() {
  const status = useAuthStore((s) => s.status)
  const loc = useLocation()
  if (status === 'booting') return <Booting />
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />
  return <Outlet />
}

export function RequireRole({ role }: { role: Role }) {
  const user = useAuthStore((s) => s.user)
  if (user?.role !== role) return <Navigate to="/" replace />
  return <Outlet />
}

export function GuestOnly() {
  const status = useAuthStore((s) => s.status)
  if (status === 'booting') return <Booting />
  if (status === 'authenticated') return <Navigate to="/" replace />
  return <Outlet />
}
