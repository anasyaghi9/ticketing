import type { ReactNode } from 'react'
import { AlertTriangle, Inbox } from 'lucide-react'
import { Button } from '../ui/Button'
import { cn } from '../ui/cn'
import { useT } from '@/i18n'

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn('animate-pulse rounded-lg bg-border/70', className)} />

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  const { t } = useT()
  return (
    <div className="flex flex-col items-center rounded-[14px] border border-dashed border-border bg-surface px-6 py-14 text-center">
      <div className="mb-4 rounded-full bg-bg p-3 text-blue-700"><Inbox className="size-6" aria-hidden /></div>
      <h3 className="text-lg">{t(title)}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-muted">{t(description)}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useT()
  return (
    <div role="alert" className="flex flex-col items-center rounded-[14px] border border-danger/30 bg-danger/5 px-6 py-12 text-center">
      <AlertTriangle className="mb-3 size-7 text-danger" aria-hidden />
      <h3 className="text-lg">{t("We couldn't load this")}</h3>
      <p className="mt-1 max-w-md text-sm text-muted">{message}</p>
      {onRetry && <Button className="mt-5" variant="outline" onClick={onRetry}>{t('Try again')}</Button>}
    </div>
  )
}

export function InlineAlert({ tone = 'error', children }: { tone?: 'error' | 'warning' | 'info'; children: ReactNode }) {
  const { t } = useT()
  const tn = { error: 'border-danger/30 bg-danger/5 text-danger', warning: 'border-warning/40 bg-warning/10 text-[#7a5206]', info: 'border-blue-500/30 bg-blue-500/5 text-blue-700' }[tone]
  return <div role={tone === 'error' ? 'alert' : 'status'} className={cn('rounded-[10px] border px-3.5 py-2.5 text-sm', tn)}>{typeof children === 'string' ? t(children) : children}</div>
}
