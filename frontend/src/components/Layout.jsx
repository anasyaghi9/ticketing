import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'

const link = ({ isActive }) => `px-3 py-1.5 rounded-lg text-sm ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`

export default function Layout() {
  const { user, logout, isOrganizer } = useAuth()
  const nav = useNavigate()
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
          <Link to="/" className="ml-4 text-lg font-bold text-indigo-700">🎟️ تذاكر</Link>
          <NavLink to="/" end className={link}>الفعاليات</NavLink>
          {user && <NavLink to="/my-bookings" className={link}>حجوزاتي</NavLink>}
          {isOrganizer && <NavLink to="/admin" className={link}>لوحة التحكم</NavLink>}
          <div className="mr-auto flex items-center gap-2">
            {user ? (
              <>
                <NavLink to="/profile" className={link}>{user.username}</NavLink>
                <button className="btn btn-ghost" onClick={() => { logout(); nav('/') }}>خروج</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost">دخول</Link>
                <Link to="/register" className="btn btn-primary">حساب جديد</Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6"><Outlet /></main>
    </div>
  )
}
