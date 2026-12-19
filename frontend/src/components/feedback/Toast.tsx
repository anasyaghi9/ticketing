import { create } from 'zustand'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'
import { useT } from '@/i18n'

type Kind = 'success' | 'error' | 'info'
interface T { id: number; kind: Kind; message: string }
interface S { items: T[]; push: (kind: Kind, message: string) => void; dismiss: (id: number) => void }
let n = 0

export const useToasts = create<S>((set, get) => ({
  items: [],
  push: (kind, message) => {
    const id = ++n
    set((s) => ({ items: [...s.items, { id, kind, message }] }))
    setTimeout(() => get().dismiss(id), 6000)
  },
  dismiss: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
}))
export const toast = {
  success: (m: string) => useToasts.getState().push('success', m),
  error: (m: string) => useToasts.getState().push('error', m),
  info: (m: string) => useToasts.getState().push('info', m),
}

const icon = { success: CheckCircle2, error: AlertCircle, info: Info }
const tone = { success: 'text-success', error: 'text-danger', info: 'text-blue-700' }

export function ToastViewport() {
  const { t: tt } = useT()
  const items = useToasts((s) => s.items)
  const dismiss = useToasts((s) => s.dismiss)
  return (
    <div aria-live="polite" className="fixed bottom-4 end-4 z-50 flex w-[min(92vw,22rem)] flex-col gap-2">
      {items.map((t) => {
        const Icon = icon[t.kind]
        return (
          <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'} className="flex items-start gap-3 rounded-[12px] border border-border bg-surface p-3 shadow-lg">
            <Icon className={`mt-0.5 size-5 shrink-0 ${tone[t.kind]}`} aria-hidden />
            <p className="flex-1 text-sm">{t.message}</p>
            <button onClick={() => dismiss(t.id)} aria-label={tt('Dismiss')} className="text-muted hover:text-text"><X className="size-4" aria-hidden /></button>
          </div>
        )
      })}
    </div>
  )
}
