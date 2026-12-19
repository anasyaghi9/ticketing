import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import { useAuth } from './auth'
import Events from './pages/Events'
import EventDetail from './pages/EventDetail'
import Login from './pages/Login'
import Register from './pages/Register'
import MyBookings from './pages/MyBookings'
import Checkout from './pages/Checkout'
import Profile from './pages/Profile'
import Dashboard from './pages/Dashboard'
import EventForm from './pages/EventForm'

function Guard({ children, organizer = false }) {
  const { user, loading, isOrganizer } = useAuth()
  const loc = useLocation()
  if (loading) return <p className="p-10 text-center text-slate-500">جارٍ التحميل…</p>
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />
  if (organizer && !isOrganizer) return <Navigate to="/" replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Events />} />
        <Route path="events/:id" element={<EventDetail />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="my-bookings" element={<Guard><MyBookings /></Guard>} />
        <Route path="checkout/:bookingId" element={<Guard><Checkout /></Guard>} />
        <Route path="profile" element={<Guard><Profile /></Guard>} />
        <Route path="admin" element={<Guard organizer><Dashboard /></Guard>} />
        <Route path="admin/events/new" element={<Guard organizer><EventForm /></Guard>} />
        <Route path="admin/events/:id" element={<Guard organizer><EventForm /></Guard>} />
        <Route path="*" element={<p className="p-10 text-center">الصفحة غير موجودة</p>} />
      </Route>
    </Routes>
  )
}
