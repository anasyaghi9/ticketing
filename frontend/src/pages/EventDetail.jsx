import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Bookings, Events } from '../api'
import { useAuth } from '../auth'
import { Alert, useFetch } from '../components/ui'
import { fmtDate, fmtPrice } from '../format'

// يرتّب المقاعد في صفوف حسب أول حرف/حروف من التسمية (مثل A12)
function groupRows(seats) {
  const rows = new Map()
  for (const s of seats) {
    const m = s.label.match(/^([^\d]*)(\d+)?/)
    const row = m?.[1] || '—'
    if (!rows.has(row)) rows.set(row, [])
    rows.get(row).push(s)
  }
  const num = (l) => parseInt(l.replace(/\D/g, ''), 10) || 0
  return [...rows.entries()].map(([r, list]) => [r, list.sort((a, b) => num(a.label) - num(b.label))])
}

export default function EventDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const nav = useNavigate()
  const { data: ev, error, loading, reload } = useFetch(() => Events.get(id), [id])
  const [sel, setSel] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const rows = useMemo(() => (ev ? groupRows(ev.seats) : []), [ev])

  const book = async () => {
    if (!user) return nav('/login', { state: { from: `/events/${id}` } })
    setErr(''); setBusy(true)
    try {
      const b = await Bookings.book(sel.id)
      nav(`/checkout/${b.id}`, { state: { booking: b, price: sel.price } })
    } catch (x) {
      setErr(x.status === 409 ? 'عذراً، هذا المقعد لم يعد متاحاً أو وصلت للحد الأقصى (4 مقاعد).' : x.message)
      setSel(null); reload()
    } finally { setBusy(false) }
  }

  if (loading) return <p className="text-slate-500">جارٍ التحميل…</p>
  if (error) return <Alert>{error}</Alert>
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <div className="card">
          <h1 className="text-2xl font-bold">{ev.title}</h1>
          <p className="mt-2 text-sm text-slate-500">📍 {ev.venue} · 🗓️ {fmtDate(ev.starts_at)}</p>
          {ev.description && <p className="mt-3 text-slate-700">{ev.description}</p>}
        </div>
        <div className="card">
          <div className="mb-4 rounded bg-slate-200 py-1 text-center text-xs text-slate-600">المسرح</div>
          {rows.length === 0 && <p className="text-sm text-slate-500">لا توجد مقاعد لهذه الفعالية بعد.</p>}
          <div className="space-y-2 overflow-x-auto" dir="ltr">
            {rows.map(([r, list]) => (
              <div key={r} className="flex items-center justify-center gap-1">
                <span className="w-6 text-xs text-slate-400">{r}</span>
                {list.map((s) => (
                  <button
                    key={s.id}
                    title={`${s.label} · ${fmtPrice(s.price)}`}
                    disabled={!s.is_available}
                    onClick={() => setSel(s)}
                    className={`h-7 w-7 shrink-0 rounded text-[10px] ${
                      sel?.id === s.id ? 'bg-indigo-600 text-white'
                      : s.is_available ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                      : 'cursor-not-allowed bg-slate-200 text-slate-400'}`}
                  >{s.label.replace(/^\D+/, '')}</button>
                ))}
              </div>
            ))}
          </div>
          <div className="mt-4 flex gap-4 text-xs text-slate-500">
            <span><i className="inline-block h-3 w-3 rounded bg-emerald-100" /> متاح</span>
            <span><i className="inline-block h-3 w-3 rounded bg-indigo-600" /> مختار</span>
            <span><i className="inline-block h-3 w-3 rounded bg-slate-200" /> محجوز</span>
          </div>
        </div>
      </div>
      <aside className="card h-fit space-y-3 lg:sticky lg:top-20">
        <h2 className="font-semibold">ملخص الحجز</h2>
        <Alert>{err}</Alert>
        {sel ? (
          <>
            <p className="text-sm">المقعد: <b>{sel.label}</b></p>
            <p className="text-sm">السعر: <b>{fmtPrice(sel.price)}</b></p>
            <p className="text-xs text-slate-500">يُحجز المقعد لك 10 دقائق لإتمام الدفع.</p>
            <button className="btn btn-primary w-full" onClick={book} disabled={busy}>{busy ? '…' : user ? 'احجز وادفع' : 'سجّل الدخول للحجز'}</button>
          </>
        ) : <p className="text-sm text-slate-500">اختر مقعداً من الخريطة.</p>}
      </aside>
    </div>
  )
}
