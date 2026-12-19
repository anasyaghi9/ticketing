import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { Auth, tokens } from './api'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!tokens.access)

  const loadMe = useCallback(async () => {
    try { setUser(await Auth.me()) } catch { tokens.clear(); setUser(null) } finally { setLoading(false) }
  }, [])

  useEffect(() => { if (tokens.access) loadMe() }, [loadMe])
  useEffect(() => {
    const h = () => setUser(null)
    window.addEventListener('auth:logout', h)
    return () => window.removeEventListener('auth:logout', h)
  }, [])

  const login = async (username, password) => {
    const t = await Auth.login(username, password)
    tokens.set(t.access, t.refresh)
    await loadMe()
  }
  const logout = () => { tokens.clear(); setUser(null) }

  return <Ctx.Provider value={{ user, loading, login, logout, isOrganizer: user?.role === 'organizer' }}>{children}</Ctx.Provider>
}
