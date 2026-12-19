import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from './cn'

type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost'
type Size = 'sm' | 'md' | 'lg'
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: Variant; size?: Size; loading?: boolean }

const variants: Record<Variant, string> = {
  primary: 'btn-shine relative overflow-hidden bg-[linear-gradient(105deg,#813bff_0%,#426cff_52%,#35bfff_100%)] text-white shadow-[0_8px_22px_-8px_rgba(80,100,255,0.7)] hover:brightness-110',
  secondary: 'bg-navy-950 text-white hover:bg-[#0b1f49]',
  outline: 'border border-border bg-surface text-text hover:border-blue-500/50 hover:bg-bg',
  danger: 'bg-danger text-white hover:opacity-90',
  ghost: 'text-blue-700 hover:bg-blue-700/10',
}
const sizes: Record<Size, string> = { sm: 'h-9 px-4 text-sm', md: 'h-10 px-5 text-sm', lg: 'h-12 px-7 text-base' }

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, disabled, className, children, type = 'button', ...rest }, ref) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined}
      className={cn('inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:cursor-not-allowed disabled:opacity-50', variants[variant], sizes[size], className)}
      {...rest}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
})

/** Router <Link> styled as a button. */
export const buttonClass = (variant: Variant = 'primary', size: Size = 'md', extra?: string) =>
  cn('inline-flex items-center justify-center gap-2 rounded-full font-semibold transition', variants[variant], sizes[size], extra)
