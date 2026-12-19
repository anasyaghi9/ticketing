import { afterEach, describe, expect, it } from 'vitest'
import { act, screen } from '@testing-library/react'
import { tr, useLang } from '@/i18n'
import { ar } from '@/i18n/ar'
import { formatPrice } from '@/utils/format'
import { LoginPage } from '@/features/auth/pages'
import { mock, renderAt, resetAuth } from '@/test/utils'

afterEach(() => act(() => useLang.getState().setLang('en')))

describe('language option', () => {
  it('keeps English as the default and falls back to English for unknown text', () => {
    expect(useLang.getState().lang).toBe('en')
    expect(tr('Sign in')).toBe('Sign in')
    act(() => useLang.getState().setLang('ar'))
    expect(tr('Some server text with no translation')).toBe('Some server text with no translation')
  })
  it('switching to Arabic sets rtl on the page and remembers the choice', () => {
    act(() => useLang.getState().setLang('ar'))
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.lang).toBe('ar')
    expect(localStorage.getItem('ticketing.lang')).toBe('ar')
    act(() => useLang.getState().setLang('en'))
    expect(document.documentElement.dir).toBe('ltr')
  })
  it('fills placeholders and keeps Latin digits in Arabic', () => {
    act(() => useLang.getState().setLang('ar'))
    expect(tr('Page {page} of {pages}', { page: 2, pages: 5 })).toBe('الصفحة 2 من 5')
    expect(formatPrice('1234.5')).toBe('1,234.50')
  })
  it('re-renders a page in Arabic when the language changes', () => {
    resetAuth(); mock.onPost('/auth/login/').reply(200, {})
    renderAt(<LoginPage />)
    expect(screen.getByText('Welcome back')).toBeInTheDocument()
    act(() => useLang.getState().setLang('ar'))
    expect(screen.getByText('أهلاً بعودتك')).toBeInTheDocument()
    expect(screen.getByLabelText('اسم المستخدم')).toBeInTheDocument()
  })
  it('every placeholder in an English key also appears in its Arabic text', () => {
    for (const [en, arabic] of Object.entries(ar)) {
      const a = (en.match(/\{\w+\}/g) ?? []).sort().join()
      const b = (arabic.match(/\{\w+\}/g) ?? []).sort().join()
      expect(b, en).toBe(a)
    }
  })
})
