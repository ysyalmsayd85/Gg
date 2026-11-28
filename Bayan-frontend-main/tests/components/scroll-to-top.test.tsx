import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ScrollToTop } from '@/components/scroll-to-top'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => ({ 'aria.scroll_to_top': 'العودة للأعلى' })[key] || key,
    direction: 'rtl' as const,
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

let scrollYValue = 0
let reducedMatches = false
const scrollTo = vi.fn()

beforeEach(() => {
  scrollYValue = 0
  reducedMatches = false
  scrollTo.mockReset()
  Object.defineProperty(window, 'scrollY', {
    value: scrollYValue,
    configurable: true,
    writable: true,
  })
  window.scrollTo = scrollTo as unknown as typeof window.scrollTo
  window.matchMedia = ((query: string) => ({
    matches: reducedMatches,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
})

afterEach(() => {
  Object.defineProperty(window, 'scrollY', {
    value: 0,
    configurable: true,
    writable: true,
  })
})

function setScroll(position: number) {
  scrollYValue = position
  Object.defineProperty(window, 'scrollY', {
    value: position,
    configurable: true,
    writable: true,
  })
  fireEvent.scroll(window)
}

describe('ScrollToTop', () => {
  it('is hidden (aria-hidden) and untabbable near the top of the page', () => {
    render(<ScrollToTop />)
    const btn = screen.getByRole('button', { hidden: true })
    expect(btn).toHaveAttribute('aria-hidden', 'true')
    expect(btn).toHaveAttribute('tabindex', '-1')
  })

  it('becomes visible after scrolling past 600px', () => {
    render(<ScrollToTop />)
    setScroll(1200)
    const btn = screen.getByRole('button')
    expect(btn).toHaveAttribute('aria-hidden', 'false')
    expect(btn).toHaveAttribute('tabindex', '0')
  })

  it('stays hidden below the 600px threshold', () => {
    render(<ScrollToTop />)
    setScroll(400)
    const btn = screen.getByRole('button', { hidden: true })
    expect(btn).toHaveAttribute('aria-hidden', 'true')
  })

  it('has an accessible label and scrolls smoothly to the top on click', () => {
    render(<ScrollToTop />)
    setScroll(1200)
    const btn = screen.getByRole('button')
    expect(btn).toHaveAccessibleName('العودة للأعلى')
    fireEvent.click(btn)
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
  })

  it('uses instant scrolling when the user prefers reduced motion', () => {
    reducedMatches = true
    render(<ScrollToTop />)
    setScroll(1200)
    fireEvent.click(screen.getByRole('button'))
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' })
  })
})