import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Events as API } from '../api'
import { Alert, Pager, useFetch } from '../components/ui'
import { fmtDate } from '../format'

export default function Events() {
  const [page, setPage] = useState(1)
  const { data, error, loading } = useFetch(() => API.list(page), [page])
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">الفعاليات القادمة</h1>
      <Alert>{error}</Alert>
      {loading && <p className="text-slate-500">جارٍ التحميل…</p>}
      {data && data.results.length === 0 && <p className="text-slate-500">لا توجد فعاليات قادمة حالياً.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.results.map((e) => (
          <Link key={e.id} to={`/events/${e.id}`} className="card transition hover:border-indigo-400 hover:shadow-md">
            <h2 className="text-lg font-semibold">{e.title}</h2>
            <p className="mt-1 text-sm text-slate-500">📍 {e.venue}</p>
            <p className="text-sm text-slate-500">🗓️ {fmtDate(e.starts_at)}</p>
            {e.description && <p className="mt-3 line-clamp-2 text-sm text-slate-600">{e.description}</p>}
          </Link>
        ))}
      </div>
      {data && <Pager page={page} count={data.count} onChange={setPage} />}
    </div>
  )
}
