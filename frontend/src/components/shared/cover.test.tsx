import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { CoverArt, coverKind } from './CoverArt'

const ev = (id: number, title: string, description = '') => ({ id, title, description })

describe('cover art', () => {
  it('chooses an illustration from the event words', () => {
    expect(coverKind(ev(1, 'Dev Summit 2099'))).toBe('conference')
    expect(coverKind(ev(2, 'Cup Final'))).toBe('stadium')
    expect(coverKind(ev(4, 'Summer Music Festival'))).toBe('concert')
  })
  it('is stable for the same event and hidden from assistive tech', () => {
    expect(coverKind(ev(7, 'Mystery'))).toBe(coverKind(ev(7, 'Mystery')))
    const { container } = render(<CoverArt event={ev(5, 'Opera Night')} />)
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('svg').length).toBeGreaterThan(0)
  })
})
