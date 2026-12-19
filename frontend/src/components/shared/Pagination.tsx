import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '../ui/Button'
import { useT } from '@/i18n'

export function Pagination({ page, count, pageSize, onChange }: { page: number; count: number; pageSize: number; onChange: (p: number) => void }) {
  const { t } = useT()
  const pages = Math.max(1, Math.ceil(count / pageSize))
  if (pages <= 1) return null
  return (
    <nav aria-label={t('Pagination')} className="mt-8 flex items-center justify-center gap-3">
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft className="size-4 rtl:-scale-x-100" aria-hidden />{t('Previous')}</Button>
      <span className="text-sm text-muted" aria-live="polite">{t('Page {page} of {pages}', { page, pages })}</span>
      <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>{t('Next')}<ChevronRight className="size-4 rtl:-scale-x-100" aria-hidden /></Button>
    </nav>
  )
}
