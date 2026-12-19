import { create } from 'zustand'
import { ar } from './ar'

export type Lang = 'en' | 'ar'
const KEY = 'ticketing.lang'

function read(): Lang {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'ar' || v === 'en') return v
  } catch { /* storage can be unavailable; fall back to English */ }
  return 'en'
}

function apply(lang: Lang) {
  if (typeof document === 'undefined') return
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
}

interface LangState { lang: Lang; setLang: (l: Lang) => void }
export const useLang = create<LangState>((set) => ({
  lang: read(),
  setLang: (lang) => {
    try { localStorage.setItem(KEY, lang) } catch { /* ignore */ }
    apply(lang)
    set({ lang })
  },
}))
apply(useLang.getState().lang)

/**
 * Translates an English source string. The English text is the key, so a missing translation
 * simply shows English. `{name}` placeholders are filled from `vars`.
 * Server messages (which arrive in English) go through the same lookup.
 */
export function tr(en: string, vars?: Record<string, string | number>): string {
  const base = useLang.getState().lang === 'ar' ? (ar[en] ?? en) : en
  return vars ? base.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`)) : base
}

/** Use in components: re-renders them when the language changes. */
export function useT() {
  const lang = useLang((s) => s.lang)
  return { t: tr, lang, rtl: lang === 'ar' }
}

/** Locale for Intl. Arabic uses the Gregorian calendar and Latin digits so dates, prices and seat labels stay consistent. */
export const intlLocale = () => (useLang.getState().lang === 'ar' ? 'ar-u-ca-gregory-nu-latn' : 'en')
