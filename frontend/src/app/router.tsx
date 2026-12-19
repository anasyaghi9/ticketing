import { createBrowserRouter, Link } from 'react-router-dom'
import { PublicLayout } from './layouts/PublicLayout'
import { GuestOnly, RequireAuth, RequireRole } from '@/features/auth/guards'
import { HomePage, EventsPage, EventDetailPage } from '@/features/events/pages'
import { LoginPage, RegisterPage } from '@/features/auth/pages'
import { ProfilePage } from '@/features/auth/ProfilePage'
import { BookingsPage } from '@/features/bookings/pages'
import { EventFormPage, OrganizerHome, SeatsPage } from '@/features/organizer/pages'
import { buttonClass } from '@/components/ui/Button'

const NotFound = () => (
  <div className="py-20 text-center"><h1 className="text-3xl">Page not found</h1><p className="mt-2 text-muted">That page doesn't exist.</p><Link to="/" className={buttonClass('primary', 'md', 'mt-6')}>Go home</Link></div>
)

export const routes = [
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/events', element: <EventsPage /> },
      { path: '/events/:id', element: <EventDetailPage /> },
      { element: <GuestOnly />, children: [{ path: '/login', element: <LoginPage /> }, { path: '/register', element: <RegisterPage /> }] },
      {
        element: <RequireAuth />,
        children: [
          { path: '/bookings', element: <BookingsPage /> },
          { path: '/profile', element: <ProfilePage /> },
          {
            element: <RequireRole role="organizer" />,
            children: [
              { path: '/organizer', element: <OrganizerHome /> },
              { path: '/organizer/events/new', element: <EventFormPage mode="create" /> },
              { path: '/organizer/events/:id/edit', element: <EventFormPage mode="edit" /> },
              { path: '/organizer/events/:id/seats', element: <SeatsPage /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]
export const router = createBrowserRouter(routes)
