import { useEffect, useState } from 'react'

export const Alert = ({ children, kind = 'error' }) =>
  children ? (
    <div className={`rounded-lg px-4 py-3 text-sm ${kind === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{children}</div>
  ) : null

export const Field = ({ label, ...p }) => (
  <label className="block space-y-1">
    <span className="text-sm text-slate-600">{label}</span>
    <input className="input" {...p} />
  </label>
)

export function Pager({ page, count, size = 20, onChange }) {
  const pages = Math.max(1, Math.ceil(count / size))
  if (pages <= 1) return null
  return (
    <div className="mt-6 flex items-center justify-center gap-3 text-sm">
      <button className="btn btn-ghost" disabled={page <= 1} onClick={() => onChange(page - 1)}>السابق</button>
      <span>{page} / {pages}</span>
      <button className="btn btn-ghost" disabled={page >= pages} onClick={() => onChange(page + 1)}>التالي</button>
    </div>
  )
}

// يجلب بيانات ويعيد {data, error, loading, reload}
export function useFetch(fn, deps) {
  const [s, set] = useState({ data: null, error: '', loading: true })
  const [n, setN] = useState(0)
  useEffect(() => {
    let off = false
    set((x) => ({ ...x, loading: true, error: '' }))
    fn().then((data) => !off && set({ data, error: '', loading: false }))
      .catch((e) => !off && set({ data: null, error: e.message, loading: false }))
    return () => { off = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n])
  return { ...s, reload: () => setN((x) => x + 1) }
}

export function Countdown({ until, onDone }) {
  const [left, setLeft] = useState(() => Math.max(0, new Date(until) - Date.now()))
  useEffect(() => {
    const t = setInterval(() => {
      const l = Math.max(0, new Date(until) - Date.now())
      setLeft(l)
      if (l === 0) { clearInterval(t); onDone?.() }
    }, 1000)
    return () => clearInterval(t)
  }, [until, onDone])
  const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000)
  return <span dir="ltr" className="font-mono">{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}</span>
}
