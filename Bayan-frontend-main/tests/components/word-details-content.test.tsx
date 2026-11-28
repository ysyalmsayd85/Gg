import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { WordDetailsContent } from '@/components/reader/word-details-content'
import type { TranslationState } from '@/lib/stores/reader-store'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ language: 'en', direction: 'ltr', t: (k: string) => k, changeLanguage: vi.fn(), isReady: true }),
}))

const BASE: TranslationState = {
  selectedText: 'بسم',
  translatedText: 'peace',
  isTranslating: false,
  error: null,
  sourceLanguage: 'ar',
  phonetic: 'bismi',
  partOfSpeech: 'noun',
  root: 'ب س م',
  difficulty: 1,
  audioUrls: { slow: 'https://cdn/slow.mp3', british: 'https://cdn/br.mp3', american: 'https://cdn/am.mp3' },
  definitions: [{ meaning: 'greeting', context: 'formal', examples: ['bismi'] }],
  alternatives: [{ part_of_speech: 'interjection', meaning: 'hi' }],
  examples: [{ sentence: 'بسم الله', translation: 'in the name of God' }],
}

function renderContent(props: Partial<Parameters<typeof WordDetailsContent>[0]> = {}) {
  return render(
    <WordDetailsContent
      translation={BASE}
      bookTitle="Kitab"
      {...props}
    />,
  )
}

describe('WordDetailsContent (FP-4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the word with the phonetic forced LTR alongside LTR metadata', () => {
    const { container } = renderContent()
    expect(screen.getByText('بسم')).toBeTruthy()
    const phonetic = container.querySelector('span[dir="ltr"]')
    expect(phonetic?.textContent).toBe('bismi')
    expect(screen.getByText('greeting')).toBeTruthy()
    expect(screen.getByText('formal')).toBeTruthy()
    expect(screen.getByText('hi')).toBeTruthy()
  })

  it('shows the loading skeleton while translating', () => {
    renderContent({ translation: { ...BASE, isTranslating: true, translatedText: '' } })
    expect(screen.getByTestId('word-details-loading')).toBeTruthy()
  })

  it('surfaces the error with a retry action when onRetry is provided', () => {
    const onRetry = vi.fn()
    renderContent({ translation: { ...BASE, error: 'translation_error' }, onRetry })
    const retry = screen.getByTestId('word-details-retry')
    fireEvent.click(retry)
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('renders no save section when not offered (saved-word view)', () => {
    renderContent()
    expect(screen.queryByTestId('word-details-save-section')).toBeNull()
  })

  it('saves via onSave when not yet saved', () => {
    const onSave = vi.fn()
    renderContent({ onSave })
    const save = screen.getByTestId('word-details-save')
    fireEvent.click(save)
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('disables the save button while a save is in flight', () => {
    const onSave = vi.fn()
    renderContent({ onSave, saving: true })
    expect((screen.getByTestId('word-details-save') as HTMLButtonElement).disabled).toBe(true)
  })

  it('shows the saved state and links to Review once saved', () => {
    const onGoToReview = vi.fn()
    renderContent({ isSaved: true, onGoToReview })
    expect(screen.getByTestId('word-details-saved')).toBeTruthy()
    fireEvent.click(screen.getByTestId('word-details-review-link'))
    expect(onGoToReview).toHaveBeenCalledTimes(1)
  })

  it('skips the review link when onGoToReview is absent', () => {
    renderContent({ isSaved: true })
    expect(screen.getByTestId('word-details-saved')).toBeTruthy()
    expect(screen.queryByTestId('word-details-review-link')).toBeNull()
  })
})