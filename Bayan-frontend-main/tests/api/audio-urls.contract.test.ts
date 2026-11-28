import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { getContract } from '@/lib/api/contracts'

// FP-5.4: locks the audio_urls contract end to end — the registry declares the
// field, and the enhanced-translation path maps audio_urls (snake_case from the
// API) into the reader store's camelCase TranslationState.audioUrls, gated by
// the TRANSLATION_ENHANCED feature flag.

const mockTranslateText = vi.fn()
vi.mock('@/lib/api/reader', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  readerApi: {
    translateText: (...args: any[]) => mockTranslateText(...args),
    getBookContent: vi.fn(),
    getBookmarks: vi.fn(),
    getNotes: vi.fn(),
  },
}))

vi.mock('@/lib/feature-flags', () => ({
  isFeatureEnabled: vi.fn(),
  FEATURE_FLAGS: {},
}))

vi.mock('@/lib/utils/translation-cache', () => ({
  getCachedTranslation: vi.fn(() => null),
  setCachedTranslation: vi.fn(),
}))

const mockSetTranslation = vi.fn()
vi.mock('@/lib/stores/reader-store', () => ({
  useReaderStore: (sel: any) =>
    sel({
      translation: {},
      setTranslation: mockSetTranslation,
      clearTranslation: vi.fn(),
    }),
}))

// eslint-disable-next-line import/first
import { useTranslationEnhanced } from '@/lib/hooks/use-translation-enhanced'
// eslint-disable-next-line import/first
import { isFeatureEnabled } from '@/lib/feature-flags'

const ENHANCED_PAYLOAD = {
  translated_text: 'peace',
  source_language: 'ar',
  target_language: 'en',
  phonetic: 'bismi',
  part_of_speech: 'noun',
  audio_urls: {
    slow: 'https://cdn.example.com/bismi-slow.mp3',
    british: 'https://cdn.example.com/bismi-british.mp3',
    american: 'https://cdn.example.com/bismi-american.mp3',
  },
}

describe('audio_urls contract (FP-5)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    mockTranslateText.mockResolvedValue(ENHANCED_PAYLOAD)
  })

  it('registry declares audio_urls as part of the TRANSLATION contract', () => {
    const contract = getContract('TRANSLATION')
    expect(contract).toBeDefined()
    expect(contract!.expected).toContain('audio_urls')
  })

  it('maps all three audio_urls into TranslationState.audioUrls (slow/british/american)', async () => {
    const { result } = renderHook(() => useTranslationEnhanced())
    await act(async () => {
      await result.current.translateWord('بسم', { sentence: 'بسم الله' })
    })

    expect(mockSetTranslation).toHaveBeenCalledWith(
      expect.objectContaining({
        selectedText: 'بسم',
        phonetic: 'bismi',
        partOfSpeech: 'noun',
        audioUrls: {
          slow: 'https://cdn.example.com/bismi-slow.mp3',
          british: 'https://cdn.example.com/bismi-british.mp3',
          american: 'https://cdn.example.com/bismi-american.mp3',
        },
      }),
    )
  })

  it('maps a partial audio_urls payload without requiring all accents', async () => {
    mockTranslateText.mockResolvedValue({
      ...ENHANCED_PAYLOAD,
      audio_urls: { slow: 'https://cdn.example.com/bismi-slow.mp3' },
    })
    const { result } = renderHook(() => useTranslationEnhanced())
    await act(async () => {
      await result.current.translateWord('بسم')
    })

    expect(mockSetTranslation).toHaveBeenCalledWith(
      expect.objectContaining({ audioUrls: { slow: 'https://cdn.example.com/bismi-slow.mp3' } }),
    )
  })

  it('drops audio_urls when TRANSLATION_ENHANCED is disabled', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(false)
    const { result } = renderHook(() => useTranslationEnhanced())
    await act(async () => {
      await result.current.translateWord('سلام')
    })

    expect(mockSetTranslation).toHaveBeenCalledWith(
      expect.objectContaining({ audioUrls: undefined, phonetic: undefined }),
    )
  })
})