import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { Alert, Field } from '../components/ui'

export default function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const from = useLocation().state?.from || '/'
  const [f, setF] = useState({ username: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { await login(f.username, f.password); nav(from, { replace: true }) }
    catch (x) { setErr(x.status === 429 ? 'محاولات كثيرة، انتظر دقيقة.' : x.status === 401 ? 'اسم المستخدم أو كلمة المرور غير صحيحة.' : x.message) }
    finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="card mx-auto mt-10 max-w-sm space-y-4">
      <h1 className="text-xl font-bold">تسجيل الدخول</h1>
      <Alert>{err}</Alert>
      <Field label="اسم المستخدم" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} required autoFocus />
      <Field label="كلمة المرور" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? '…' : 'دخول'}</button>
      <p className="text-center text-sm text-slate-500">ما عندك حساب؟ <Link className="text-indigo-600" to="/register">سجّل الآن</Link></p>
    </form>
  )
}
