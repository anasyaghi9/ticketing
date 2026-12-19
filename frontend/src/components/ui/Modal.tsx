import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from './Button'
import { useT } from '@/i18n'

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { t } = useT()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) { if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '') }
    if (!open && d.open && typeof d.close === 'function') d.close()
  }, [open])
  if (!open) return null
  return (
    <dialog ref={ref} onClose={onClose} onCancel={onClose} aria-labelledby="modal-title"
      className="m-auto w-[min(92vw,28rem)] rounded-[14px] border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-navy-950/50">
      <div className="p-6">
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 id="modal-title" className="text-lg">{title}</h2>
          <button onClick={onClose} aria-label={t('Close')} className="rounded-md p-1 text-muted hover:bg-bg"><X className="size-5" aria-hidden /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function ConfirmDialog({ open, title, message, confirmLabel, danger, loading, onConfirm, onClose }: {
  open: boolean; title: string; message: string; confirmLabel?: string; danger?: boolean; loading?: boolean; onConfirm: () => void; onClose: () => void
}) {
  const { t } = useT()
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm text-muted">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={loading}>{t('Keep it')}</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel ?? t('Confirm')}</Button>
      </div>
    </Modal>
  )
}
