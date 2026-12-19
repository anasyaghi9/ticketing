import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Auth } from '../api'
import { useAuth } from '../auth'
import { Alert, Field } from '../components/ui'

export default function Register() {
  const { login } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ username: '', email: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { await Auth.register(f); await login(f.username, f.password); nav('/') }
    catch (x) { setErr(x.message) }
    finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="card mx-auto mt-10 max-w-sm space-y-4">
      <h1 className="text-xl font-bold">حساب جديد</h1>
      <Alert>{err}</Alert>
      <Field label="اسم المستخدم" value={f.username} onChange={set('username')} required />
      <Field label="البريد الإلكتروني" type="email" value={f.email} onChange={set('email')} required />
      <Field label="كلمة المرور" type="password" value={f.password} onChange={set('password')} required minLength={8} />
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? '…' : 'إنشاء الحساب'}</button>
      <p className="text-center text-sm text-slate-500">عندك حساب؟ <Link className="text-indigo-600" to="/login">دخول</Link></p>
    </form>
  )
}
