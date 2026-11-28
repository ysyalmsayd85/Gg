import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

import { FeatureDisabled } from '@/components/feature-disabled'

describe('FeatureDisabled', () => {
  it('renders disabled message', () => {
    render(<FeatureDisabled />)
    expect(screen.getByText('common.feature_disabled')).toBeTruthy()
  })
})
