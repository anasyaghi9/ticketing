import axios from 'axios'
import { tr } from '@/i18n'

/** Turns DRF error bodies ({detail}, field errors, lists) and network failures into one readable string. */
export function getErrorMessage(err: unknown, fallback = tr('Something went wrong. Please try again.')): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) return tr('Cannot reach the server. Check your connection and try again.')
    const msg = flatten(err.response.data)
    if (msg) return msg
    if (err.response.status === 429) return tr('Too many requests. Please wait a moment and try again.')
    if (err.response.status >= 500) return tr('The server had a problem. Please try again shortly.')
    return fallback
  }
  return err instanceof Error && err.message ? err.message : fallback
}

function flatten(data: unknown): string {
  if (!data) return ''
  if (typeof data === 'string') return data.length < 300 && !data.trim().startsWith('<') ? tr(data) : ''
  if (Array.isArray(data)) return data.map(flatten).filter(Boolean).join(' ')
  if (typeof data === 'object') {
    const d = data as Record<string, unknown>
    if (typeof d.detail === 'string') return tr(d.detail)
    return Object.entries(d)
      .map(([k, v]) => {
        const m = flatten(v)
        return m ? (k === 'non_field_errors' ? m : `${k}: ${m}`) : ''
      })
      .filter(Boolean)
      .join(' ')
  }
  return ''
}

export function getStatus(err: unknown): number | undefined {
  return axios.isAxiosError(err) ? err.response?.status : undefined
}

/** Maps DRF field errors to a record so forms can show them under the right input. */
export function getFieldErrors(err: unknown): Record<string, string> {
  if (!axios.isAxiosError(err) || !err.response || typeof err.response.data !== 'object' || !err.response.data) return {}
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(err.response.data as Record<string, unknown>)) {
    if (k === 'detail' || k === 'non_field_errors') continue
    const m = flatten(v)
    if (m) out[k] = m
  }
  return out
}
