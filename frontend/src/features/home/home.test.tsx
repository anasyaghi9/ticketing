import { beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { HomePage } from '@/features/events/pages'
import { mock, renderAt, resetAuth } from '@/test/utils'

beforeEach(() => resetAuth())

describe('home hero', () => {
  it('shows the headline and a working Explore Events link, with live events below', async () => {
    mock.onGet('/events/').reply(200, { count: 1, next: null, previous: null, results: [{ id: 1, title: 'Live Event', description: '', venue: 'Hall', starts_at: '2099-01-01T18:00:00Z' }] })
    renderAt(<HomePage />)
    const h1 = screen.getByRole('heading', { level: 1 })
    expect(h1).toHaveTextContent('Find your next event, and pick the perfect seat.')
    expect(screen.getByRole('link', { name: /Explore Events/ })).toHaveAttribute('href', '/events')
    expect(await screen.findByText('Live Event')).toBeInTheDocument()
  })
  it('hides all decorative hero art from assistive technology', () => {
    mock.onGet('/events/').reply(200, { count: 0, next: null, previous: null, results: [] })
    const { container } = renderAt(<HomePage />)
    const svgs = Array.from(container.querySelectorAll('section[aria-labelledby="hero-title"] svg'))
    expect(svgs.length).toBeGreaterThan(5)
    expect(svgs.filter((el) => !el.closest('[aria-hidden]'))).toHaveLength(0)
  })
})
