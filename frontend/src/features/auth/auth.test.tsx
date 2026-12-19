import { beforeEach, describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LoginPage, RegisterPage } from './pages'
import { RequireAuth, RequireRole } from './guards'
import { useAuthStore } from '@/stores/auth'
import { Route, Routes } from 'react-router-dom'
import { attendee, mock, organizer, renderAt, resetAuth } from '@/test/utils'

beforeEach(() => resetAuth())

describe('login form', () => {
  it('validates required fields before calling the API', async () => {
    renderAt(<LoginPage />, { path: '/login', route: '/login' })
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Enter your username.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(mock.history.post).toHaveLength(0)
  })

  it('signs in and stores the session on success', async () => {
    mock.onPost('/auth/login/').reply(200, { access: 'a1', refresh: 'r1' })
    mock.onGet('/auth/me/').reply(200, attendee)
    renderAt(<LoginPage />, { path: '/login', route: '/login' })
    await userEvent.type(screen.getByLabelText('Username'), 'ann')
    await userEvent.type(screen.getByLabelText('Password'), 'secret-pass')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(useAuthStore.getState().user?.username).toBe('ann'))
    expect(useAuthStore.getState().accessToken).toBe('a1')
    expect(localStorage.length).toBe(0)
  })

  it('shows a clear message on wrong credentials', async () => {
    mock.onPost('/auth/login/').reply(401, { detail: 'No active account' })
    renderAt(<LoginPage />, { path: '/login', route: '/login' })
    await userEvent.type(screen.getByLabelText('Username'), 'ann')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Incorrect username or password.')).toBeInTheDocument()
  })
})

describe('register form', () => {
  it('rejects a short password and an invalid email', async () => {
    renderAt(<RegisterPage />, { path: '/register', route: '/register' })
    await userEvent.type(screen.getByLabelText('Username'), 'ann')
    await userEvent.type(screen.getByLabelText('Email'), 'nope')
    await userEvent.type(screen.getByLabelText('Password'), 'short')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByText('At least 8 characters.')).toBeInTheDocument()
  })

  it('shows field errors returned by the server', async () => {
    mock.onPost('/auth/register/').reply(400, { username: ['A user with that username already exists.'] })
    renderAt(<RegisterPage />, { path: '/register', route: '/register' })
    await userEvent.type(screen.getByLabelText('Username'), 'ann')
    await userEvent.type(screen.getByLabelText('Email'), 'ann@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'long-enough-1')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText(/already exists/)).toBeInTheDocument()
  })
})

describe('route protection', () => {
  const tree = (
    <Routes>
      <Route path="/login" element={<div>login screen</div>} />
      <Route element={<RequireAuth />}>
        <Route path="/bookings" element={<div>bookings screen</div>} />
        <Route element={<RequireRole role="organizer" />}>
          <Route path="/organizer" element={<div>organizer screen</div>} />
        </Route>
      </Route>
      <Route path="/" element={<div>home screen</div>} />
    </Routes>
  )
  it('redirects anonymous users to login', () => {
    renderAt(tree, { path: '*', route: '/bookings' })
    expect(screen.getByText('login screen')).toBeInTheDocument()
  })
  it('lets an attendee in but keeps them out of organizer routes', () => {
    resetAuth(attendee)
    renderAt(tree, { path: '*', route: '/bookings' })
    expect(screen.getByText('bookings screen')).toBeInTheDocument()
  })
  it('redirects an attendee away from organizer routes', () => {
    resetAuth(attendee)
    renderAt(tree, { path: '*', route: '/organizer' })
    expect(screen.getByText('home screen')).toBeInTheDocument()
  })
  it('allows an organizer', () => {
    resetAuth(organizer)
    renderAt(tree, { path: '*', route: '/organizer' })
    expect(screen.getByText('organizer screen')).toBeInTheDocument()
  })
})
