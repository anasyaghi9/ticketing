import { forwardRef, useId, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from './cn'
import { useT } from '@/i18n'

interface FieldProps { label: string; error?: string; hint?: string }
const base = 'w-full rounded-[12px] border bg-surface px-3 text-sm text-text placeholder:text-muted/70 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/25 disabled:bg-bg'

function Wrap({ id, label, error, hint, children }: FieldProps & { id: string; children: React.ReactNode }) {
  const { t } = useT()
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-text">{t(label)}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="text-xs text-muted">{t(hint)}</p>}
      {error && <p id={`${id}-err`} role="alert" className="text-xs text-danger">{t(error)}</p>}
    </div>
  )
}
const describe = (id: string, error?: string, hint?: string) => (error ? `${id}-err` : hint ? `${id}-hint` : undefined)

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & FieldProps>(function Input(
  { label, error, hint, className, ...rest }, ref) {
  const id = useId()
  return (
    <Wrap id={id} label={label} error={error} hint={hint}>
      <input ref={ref} id={id} aria-invalid={!!error} aria-describedby={describe(id, error, hint)}
        className={cn(base, 'h-11', error ? 'border-danger' : 'border-border', className)} dir="auto" {...rest} />
    </Wrap>
  )
})

export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & FieldProps>(function PasswordInput(
  { label, error, hint, className, ...rest }, ref) {
  const id = useId()
  const { t } = useT()
  const [show, setShow] = useState(false)
  return (
    <Wrap id={id} label={label} error={error} hint={hint}>
      <div className="relative">
        <input ref={ref} id={id} type={show ? 'text' : 'password'} aria-invalid={!!error} aria-describedby={describe(id, error, hint)}
          className={cn(base, 'h-11 pe-10', error ? 'border-danger' : 'border-border', className)} dir="ltr" {...rest} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t('Hide password') : t('Show password')}
          className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-muted hover:text-text">
          {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
    </Wrap>
  )
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps>(function Textarea(
  { label, error, hint, className, ...rest }, ref) {
  const id = useId()
  return (
    <Wrap id={id} label={label} error={error} hint={hint}>
      <textarea ref={ref} id={id} rows={4} aria-invalid={!!error} aria-describedby={describe(id, error, hint)}
        className={cn(base, 'py-2', error ? 'border-danger' : 'border-border', className)} dir="auto" {...rest} />
    </Wrap>
  )
})
