import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bookings } from '../api'
import { Alert, useFetch } from '../components/ui'
import { bookingStatus, fmtDate } from '../format'

export default function MyBookings() {
  const paid = useLocation().state?.paid
  const { data, error, loading, reload } = useFetch(() => Bookings.mine(1), [])
  const [err, setErr] = useState('')
  const cancel = async (id) => {
    if (!confirm('إلغاء هذا الحجز؟')) return
    setErr('')
    try { await Bookings.cancel(id); reload() } catch (x) { setErr(x.message) }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">حجوزاتي</h1>
      {paid && <Alert kind="ok">تم الدفع وتأكيد حجزك 🎉</Alert>}
      <Alert>{err || error}</Alert>
      {loading && <p className="text-slate-500">جارٍ التحميل…</p>}
      {data?.results.length === 0 && <p className="text-slate-500">ما عندك حجوزات بعد. <Link className="text-indigo-600" to="/">تصفّح الفعاليات</Link></p>}
      <div className="space-y-3">
        {data?.results.map((b) => {
          const [label, cls] = bookingStatus[b.status] || [b.status, 'bg-slate-100']
          return (
            <div key={b.id} className="card flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{b.event_title}</p>
                <p className="text-sm text-slate-500">مقعد {b.seat_label} · {fmtDate(b.created_at)}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs ${cls}`}>{label}</span>
              {b.status === 'pending' && (
                <>
                  <Link className="btn btn-primary" to={`/checkout/${b.id}`}>ادفع</Link>
                  <button className="btn btn-ghost" onClick={() => cancel(b.id)}>إلغاء</button>
                </>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
