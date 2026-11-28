import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

import { PremiumWelcomeScreen } from '@/components/bayan/premium/welcome-screen'

describe('PremiumWelcomeScreen localized prompts', () => {
  const onSelectPrompt = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the generic welcome title without a user name', () => {
    render(<PremiumWelcomeScreen onSelectPrompt={onSelectPrompt} />)
    expect(screen.getByText('bayan.welcome_title')).toBeTruthy()
    expect(screen.getByText('bayan.welcome_tagline')).toBeTruthy()
  })

  it('renders the personalized title via i18n key when a user name is given', () => {
    render(<PremiumWelcomeScreen onSelectPrompt={onSelectPrompt} userName="أحمد" />)
    expect(screen.getByText('bayan.welcome_back_user')).toBeTruthy()
    expect(screen.queryByText('bayan.welcome_title')).toBeNull()
  })

  it('renders all suggestion cards from i18n keys', () => {
    render(<PremiumWelcomeScreen onSelectPrompt={onSelectPrompt} />)
    for (const label of [
      'bayan.card_explain_label',
      'bayan.card_summarize_label',
      'bayan.card_code_label',
      'bayan.card_translate_label',
      'bayan.card_plan_label',
    ]) {
      expect(screen.getByText(label)).toBeTruthy()
    }
  })

  it('emits the translated card prompt on click', () => {
    render(<PremiumWelcomeScreen onSelectPrompt={onSelectPrompt} />)
    fireEvent.click(screen.getByText('bayan.card_summarize_label'))
    expect(onSelectPrompt).toHaveBeenCalledWith('bayan.card_summarize_prompt')
  })

  it('renders quick prompts from i18n keys and emits them on click', () => {
    render(<PremiumWelcomeScreen onSelectPrompt={onSelectPrompt} />)
    const quick = screen.getByText('bayan.quick_book_recs')
    fireEvent.click(quick)
    expect(onSelectPrompt).toHaveBeenCalledWith('bayan.quick_book_recs')
    expect(screen.getByText('bayan.quick_write_email')).toBeTruthy()
    expect(screen.getByText('bayan.quick_plan_week')).toBeTruthy()
  })
})
