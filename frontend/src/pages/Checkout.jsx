import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Bookings, Payments } from '../api'
import { Alert, Countdown, Field, useFetch } from '../components/ui'
import { fmtPrice } from '../format'

export default function Checkout() {
  const { bookingId } = useParams()
  const nav = useNavigate()
  const st = useLocation().state
  // نجلب الحجز من القائمة لنضمن صحة الحالة حتى بعد تحديث الصفحة
  const { data, loading, error, reload } = useFetch(async () => {
    const r = await Bookings.mine(1)
    return r.results.find((b) => String(b.id) === bookingId) || null
  }, [bookingId])
  const [card, setCard] = useState('')
  const [err, setErr] = useState('')
  const [phase, setPhase] = useState('form') // form | submitting | waiting
  const [expired, setExpired] = useState(false)

  const pay = async (e) => {
    e.preventDefault(); setErr(''); setPhase('submitting')
    try {
      const p = await Payments.start(Number(bookingId))
      await Payments.pay(p.reference, card.replace(/\s/g, ''))
      setPhase('waiting')
      poll(0)
    } catch (x) { setErr(x.message); setPhase('form') }
  }
  // الدفع غير متزامن (webhook)؛ نسأل عن حالة الحجز حتى تتأكد
  const poll = async (n) => {
    const r = await Bookings.mine(1).catch(() => null)
    const b = r?.results.find((x) => String(x.id) === bookingId)
    if (b?.status === 'confirmed') return nav('/my-bookings', { state: { paid: true } })
    if (n >= 20) { setErr('لم يصل تأكيد الدفع بعد. تفقّد حجوزاتي بعد قليل.'); return setPhase('form') }
    setTimeout(() => poll(n + 1), 1500)
  }
  const cancel = async () => {
    try { await Bookings.cancel(bookingId); nav('/my-bookings') } catch (x) { setErr(x.message) }
  }

  if (loading) return <p className="text-slate-500">جارٍ التحميل…</p>
  if (error) return <Alert>{error}</Alert>
  if (!data) return <Alert>الحجز غير موجود.</Alert>
  if (data.status !== 'pending' || expired)
    return <div className="card mx-auto max-w-md space-y-3"><p>هذا الحجز لم يعد قابلاً للدفع.</p><Link className="btn btn-primary" to="/my-bookings">حجوزاتي</Link></div>

  return (
    <form onSubmit={pay} className="card mx-auto max-w-md space-y-4">
      <h1 className="text-xl font-bold">إتمام الدفع</h1>
      <div className="rounded-lg bg-slate-50 p-3 text-sm">
        <p>{data.event_title} — مقعد <b>{data.seat_label}</b></p>
        {st?.price && <p>المبلغ: <b>{fmtPrice(st.price)}</b></p>}
        <p className="mt-1 text-amber-700">ينتهي الحجز خلال <Countdown until={data.hold_expires_at} onDone={() => setExpired(true)} /></p>
      </div>
      <Alert>{err}</Alert>
      <Field label="رقم البطاقة" inputMode="numeric" placeholder="4242 4242 4242 4242" value={card} onChange={(e) => setCard(e.target.value)} required dir="ltr" />
      <p className="text-xs text-slate-400">بوابة تجريبية: البطاقة 4242424242424242 تنجح، وأي رقم آخر يُرفض.</p>
      <button className="btn btn-primary w-full" disabled={phase !== 'form'}>
        {phase === 'form' ? 'ادفع الآن' : phase === 'submitting' ? 'جارٍ الإرسال…' : 'بانتظار تأكيد البوابة…'}
      </button>
      <button type="button" className="btn btn-ghost w-full" onClick={cancel} disabled={phase !== 'form'}>إلغاء الحجز</button>
    </form>
  )
}
