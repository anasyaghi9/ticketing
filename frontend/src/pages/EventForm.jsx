import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Events } from '../api'
import { Alert, Field } from '../components/ui'

const toLocal = (iso) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16) }

export default function EventForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const [f, setF] = useState({ title: '', description: '', venue: '', starts_at: '' })
  const [seats, setSeats] = useState({ rows: 'A,B,C', per_row: 10, price: '50.00' })
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')

  useEffect(() => {
    if (id) Events.get(id).then((e) => setF({ title: e.title, description: e.description || '', venue: e.venue, starts_at: toLocal(e.starts_at) })).catch((x) => setErr(x.message))
  }, [id])

  const save = async (e) => {
    e.preventDefault(); setErr(''); setOk('')
    const body = { ...f, starts_at: new Date(f.starts_at).toISOString() }
    try {
      if (id) { await Events.update(id, body); setOk('تم الحفظ') }
      else { const c = await Events.create(body); nav(`/admin/events/${c.id}`) }
    } catch (x) { setErr(x.message) }
  }
  const addSeats = async (e) => {
    e.preventDefault(); setErr(''); setOk('')
    try {
      const r = await Events.addSeats(id, { rows: seats.rows.split(',').map((s) => s.trim()).filter(Boolean), per_row: Number(seats.per_row), price: seats.price })
      setOk(`تم إنشاء ${r.created} مقعد`)
    } catch (x) { setErr(x.message) }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Alert>{err}</Alert><Alert kind="ok">{ok}</Alert>
      <form onSubmit={save} className="card space-y-4">
        <h1 className="text-xl font-bold">{id ? 'تعديل الفعالية' : 'فعالية جديدة'}</h1>
        <Field label="العنوان" value={f.title} onChange={set('title')} required />
        <Field label="المكان" value={f.venue} onChange={set('venue')} required />
        <Field label="الموعد" type="datetime-local" value={f.starts_at} onChange={set('starts_at')} required />
        <label className="block space-y-1"><span className="text-sm text-slate-600">الوصف</span>
          <textarea className="input" rows={3} value={f.description} onChange={set('description')} /></label>
        <button className="btn btn-primary">{id ? 'حفظ' : 'إنشاء'}</button>
      </form>
      {id && (
        <form onSubmit={addSeats} className="card space-y-4">
          <h2 className="font-semibold">إضافة مقاعد</h2>
          <Field label="الصفوف (مفصولة بفاصلة)" value={seats.rows} onChange={(e) => setSeats({ ...seats, rows: e.target.value })} dir="ltr" />
          <div className="grid grid-cols-2 gap-3">
            <Field label="مقاعد لكل صف" type="number" min="1" value={seats.per_row} onChange={(e) => setSeats({ ...seats, per_row: e.target.value })} />
            <Field label="السعر" value={seats.price} onChange={(e) => setSeats({ ...seats, price: e.target.value })} dir="ltr" />
          </div>
          <button className="btn btn-primary">إنشاء المقاعد</button>
        </form>
      )}
    </div>
  )
}
