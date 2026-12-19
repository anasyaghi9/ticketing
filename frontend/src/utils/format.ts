import { intlLocale } from '@/i18n'

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat(intlLocale(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
export const formatTime = (iso: string) => new Intl.DateTimeFormat(intlLocale(), { hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
export const formatDateTime = (iso: string) => `${formatDate(iso)} · ${formatTime(iso)}`
export const formatPrice = (p: string | number) => Number(p).toLocaleString(intlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const monthDay = (iso: string) => {
  const d = new Date(iso)
  return { month: new Intl.DateTimeFormat(intlLocale(), { month: 'short' }).format(d).toUpperCase(), day: String(d.getDate()) }
}
