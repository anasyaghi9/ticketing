import { useEffect, useState } from 'react'
import { Timer } from 'lucide-react'

/** Counts down to the server-provided expiry. Never extends or alters it. */
export function useRemaining(expiresAt: string | null, now: () => number = Date.now) {
  const calc = () => (expiresAt ? Math.max(0, new Date(expiresAt).getTime() - now()) : 0)
  const [ms, setMs] = useState(calc)
  useEffect(() => {
    setMs(calc())
    if (!expiresAt) return
    const t = setInterval(() => setMs(calc()), 1000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt])
  return ms
}

export function Countdown({ expiresAt, onExpire }: { expiresAt: string | null; onExpire?: () => void }) {
  const ms = useRemaining(expiresAt)
  useEffect(() => { if (expiresAt && ms === 0) onExpire?.() }, [ms, expiresAt, onExpire])
  const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000)
  if (!expiresAt) return null
  return (
    <span className="inline-flex items-center gap-1.5 font-medium tabular-nums" role="timer" aria-label={ms === 0 ? 'Hold expired' : `Hold expires in ${m} minutes ${s} seconds`}>
      <Timer className="size-4" aria-hidden />{ms === 0 ? 'Expired' : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`}
    </span>
  )
}
