import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: vi.fn(() => ({ language: 'en', direction: 'ltr', isReady: true })),
}))

import { LanguageInit } from '@/components/language-init'

describe('LanguageInit', () => {
  it('sets lang and dir attributes on document when ready', () => {
    render(<LanguageInit />)
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('does not touch document attributes before translations are ready', async () => {
    const { useLanguage } = await import('@/lib/hooks/use-language')
    vi.mocked(useLanguage).mockReturnValue({
      language: 'ar',
      direction: 'rtl',
      isReady: false,
    })
    document.documentElement.lang = 'en'
    document.documentElement.dir = 'ltr'
    render(<LanguageInit />)
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })
})