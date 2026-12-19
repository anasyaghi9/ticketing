import { createContext, useContext, type HTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from './cn'
import { useT } from '@/i18n'

/** The layout's dark page band registers its slot here so a page title can render inside it. */
export const BandSlotContext = createContext<HTMLElement | null>(null)

export function Card({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-[20px] border border-border bg-surface p-5 shadow-[0_2px_10px_-4px_rgba(11,31,73,0.12)]', className)} {...p} />
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  useT()
  const slot = useContext(BandSlotContext)
  const inBand = !!slot
  const body = (
    <div className={cn('flex flex-wrap items-end justify-between gap-4', !inBand && 'mb-8')}>
      <div>
        <h1 className={cn('text-3xl font-extrabold tracking-tight sm:text-4xl', inBand && '!text-white')}>{title}</h1>
        {description && <div className={cn('mt-2 max-w-2xl', inBand ? 'text-[#b9c8e5]' : 'text-muted')}>{description}</div>}
      </div>
      {actions}
    </div>
  )
  return slot ? createPortal(body, slot) : body
}

export function SectionHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  const { t } = useT()
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-xl">{t(title)}</h2>
        {description && <p className="mt-1 text-sm text-muted">{t(description)}</p>}
      </div>
      {actions}
    </div>
  )
}
