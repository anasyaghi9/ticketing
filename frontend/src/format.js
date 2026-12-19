export const fmtDate = (s) => new Date(s).toLocaleString('ar', { dateStyle: 'medium', timeStyle: 'short' })
export const fmtPrice = (p) => Number(p).toLocaleString('en', { minimumFractionDigits: 2 })
export const bookingStatus = {
  pending: ['بانتظار الدفع', 'bg-amber-100 text-amber-800'],
  confirmed: ['مؤكد', 'bg-emerald-100 text-emerald-800'],
  cancelled: ['ملغي', 'bg-slate-200 text-slate-700'],
  expired: ['منتهي', 'bg-red-100 text-red-800'],
}
