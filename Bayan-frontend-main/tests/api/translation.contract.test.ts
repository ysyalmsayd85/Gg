import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readerApi } from '@/lib/api/reader'
import { getContract } from '@/lib/api/contracts'
import apiClient from '@/lib/api/client'
import { isFeatureEnabled } from '@/lib/feature-flags'

// FP-3.1: POST /translate canonical contract (pair with BP-3). The frontend
// sends the exact { text, target_language, source_language?, context? } shape
// and maps the enhanced response (phonetic, part-of-speech, definitions,
// examples, alternatives, difficulty, root, audio_urls) into the reader store.
// Asserted without a live backend (shared axios client mocked): locks the
// URL/method/body the frontend emits and the response mapping.

vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

vi.mock('@/lib/feature-flags', () => ({
  isFeatureEnabled: vi.fn(),
  FEATURE_FLAGS: {},
}))

describe('translation contract (FP-3)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isFeatureEnabled).mockReturnValue(false)
  })

  it('registry declares the TRANSLATION endpoint', () => {
    const contract = getContract('TRANSLATION')
    expect(contract).toBeDefined()
    expect(contract!.status).toBe('pending')
    expect(contract!.featureFlag).toBe('TRANSLATION_ENHANCED')
    expect(contract!.endpoints).toContainEqual(
      expect.objectContaining({ method: 'post', path: '/translate' }),
    )
    expect(contract!.expected).toContain('target_language')
    expect(contract!.expected).toContain('audio_urls')
  })

  it('translateText posts the canonical request shape with explicit target + source', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { translated_text: 'hello', source_language: 'ar', target_language: 'en' },
    })

    const result = await readerApi.translateText('مرحبا', 'en', 'ar')

    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith(
      '/translate',
      { text: 'مرحبا', target_language: 'en', source_language: 'ar' },
      undefined,
    )
    expect(result).toMatchObject({ translated_text: 'hello', source_language: 'ar', target_language: 'en' })
  })

  it('translateText sends context and omits source_language when auto', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { translated_text: 'x' } })

    await readerApi.translateText('كتاب', 'en', undefined, {
      sentence: 'هذا كتاب',
      paragraph: 'هذا كتاب كبير',
      book_title: 'Title',
      book_author: 'Author',
    })

    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith(
      '/translate',
      {
        text: 'كتاب',
        target_language: 'en',
        context: {
          sentence: 'هذا كتاب',
          paragraph: 'هذا كتاب كبير',
          book_title: 'Title',
          book_author: 'Author',
        },
      },
      undefined,
    )
  })

  it('translateText passes an AbortSignal through to the client when provided', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { translated_text: 'x' } })
    const controller = new AbortController()

    await readerApi.translateText('مرحبا', 'en', undefined, undefined, controller.signal)

    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith(
      '/translate',
      expect.objectContaining({ text: 'مرحبا' }),
      { signal: controller.signal },
    )
  })

  it('maps the full enhanced response shape', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: {
        translated_text: 'hello',
        source_language: 'ar',
        target_language: 'en',
        phonetic: 'marhaban',
        part_of_speech: 'noun',
        definitions: [{ meaning: 'greeting', context: 'formal', examples: ['marhaban'] }],
        examples: [{ sentence: 'مرحبا', translation: 'hello' }],
        alternatives: [{ part_of_speech: 'interjection', meaning: 'hi' }],
        difficulty: 1,
        root: 'ر ح ب',
        audio_urls: { american: 'https://x/a.mp3', slow: 'https://x/slow.mp3' },
      },
    })

    const result = await readerApi.translateText('مرحبا', 'en', 'ar')

    expect(result.phonetic).toBe('marhaban')
    expect(result.part_of_speech).toBe('noun')
    expect(result.definitions?.[0]).toMatchObject({ meaning: 'greeting' })
    expect(result.examples?.[0]?.sentence).toBe('مرحبا')
    expect(result.alternatives?.[0]).toMatchObject({ part_of_speech: 'interjection' })
    expect(result.difficulty).toBe(1)
    expect(result.root).toBe('ر ح ب')
    expect(result.audio_urls).toMatchObject({ american: 'https://x/a.mp3', slow: 'https://x/slow.mp3' })
  })
})
