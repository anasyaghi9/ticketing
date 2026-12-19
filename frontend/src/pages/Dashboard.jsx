import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Events } from '../api'
import { Alert, Pager, useFetch } from '../components/ui'
import { fmtDate } from '../format'

export default function Dashboard() {
  const [page, setPage] = useState(1)
  const { data, error, loading, reload } = useFetch(() => Events.list(page), [page])
  const [err, setErr] = useState('')
  const del = async (id) => {
    if (!confirm('حذف الفعالية نهائياً؟')) return
    try { await Events.remove(id); reload() } catch (x) { setErr(x.message) }
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">لوحة المنظّم</h1>
        <Link to="/admin/events/new" className="btn btn-primary">+ فعالية جديدة</Link>
      </div>
      <p className="text-sm text-slate-500">ملاحظة: الـ API يعرض الفعاليات القادمة فقط، وتعديل/حذف أي فعالية متاح لصاحبها فقط.</p>
      <Alert>{err || error}</Alert>
      {loading && <p className="text-slate-500">جارٍ التحميل…</p>}
      {data && (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr><th className="p-3 text-right">الفعالية</th><th className="p-3 text-right">المكان</th><th className="p-3 text-right">الموعد</th><th className="p-3" /></tr>
            </thead>
            <tbody>
              {data.results.map((e) => (
                <tr key={e.id} className="border-t border-slate-100">
                  <td className="p-3 font-medium">{e.title}</td>
                  <td className="p-3">{e.venue}</td>
                  <td className="p-3">{fmtDate(e.starts_at)}</td>
                  <td className="space-x-2 space-x-reverse p-3 text-left">
                    <Link className="btn btn-ghost" to={`/admin/events/${e.id}`}>تعديل / مقاعد</Link>
                    <button className="btn btn-danger" onClick={() => del(e.id)}>حذف</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pager page={page} count={data.count} onChange={setPage} />}
    </div>
  )
}
