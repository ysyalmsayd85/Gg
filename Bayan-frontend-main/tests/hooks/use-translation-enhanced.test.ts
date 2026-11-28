import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ language: 'ar', direction: 'rtl', t: (k: string) => k, changeLanguage: vi.fn(), isReady: true }),
}))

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

const mockSetTranslation = vi.fn()
const mockClearTranslation = vi.fn()
vi.mock('@/lib/stores/reader-store', () => ({
  useReaderStore: (sel: any) =>
    sel({
      translation: {},
      setTranslation: mockSetTranslation,
      clearTranslation: mockClearTranslation,
    }),
}))

import { useTranslationEnhanced } from '@/lib/hooks/use-translation-enhanced'

describe('useTranslationEnhanced abort handling (2.2)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockTranslateText.mockImplementation(
      (_text: string, _to: string, _from: string | undefined, _ctx: unknown, signal?: AbortSignal) =>
        new Promise((resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
          setTimeout(() => resolve({ translated_text: 'ترجمة' , source_language: 'en', target_language: 'ar' }), 10)
        }),
    )
  })

  it('passes an AbortSignal to readerApi.translateText so in-flight requests can cancel', async () => {
    const { result } = renderHook(() => useTranslationEnhanced())
    act(() => { result.current.translateWord('hello') })

    await waitFor(() => expect(mockTranslateText).toHaveBeenCalled())
    const signalArg = mockTranslateText.mock.calls[0][4]
    expect(signalArg).toBeInstanceOf(AbortSignal)
  })

  it('aborts the previous in-flight request when a new translation starts', async () => {
    const { result } = renderHook(() => useTranslationEnhanced())
    act(() => { result.current.translateWord('first') })
    await waitFor(() => expect(mockTranslateText).toHaveBeenCalledTimes(1))

    const firstSignal = mockTranslateText.mock.calls[0][4] as AbortSignal
    expect(firstSignal.aborted).toBe(false)

    act(() => { result.current.translateWord('second') })
    await waitFor(() => expect(mockTranslateText).toHaveBeenCalledTimes(2))

    expect(firstSignal.aborted).toBe(true)
  })

  it('does not apply a stale result after an earlier request is aborted', async () => {    // Resolve promptly unless aborted; if aborted the signal rejects it.
    mockTranslateText.mockImplementation(
      (text: string, _to: string, _f: string | undefined, _c: unknown, signal?: AbortSignal) =>
        new Promise((resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
          setTimeout(() => resolve({ translated_text: `stale-${text}` }), 10)
        }),
    )
    const { result } = renderHook(() => useTranslationEnhanced())

    act(() => { result.current.translateWord('FIRST') })
    await waitFor(() => expect(mockTranslateText).toHaveBeenCalledTimes(1))

    // Starting a second translation aborts the first request.
    act(() => { result.current.translateWord('SECOND') })
    await waitFor(() => expect(mockTranslateText).toHaveBeenCalledTimes(2))

    await act(async () => { await new Promise((r) => setTimeout(r, 30)) })

    // The aborted FIRST request must not publish its (stale) result, while the
    // SECOND (live) request may.
    expect(mockSetTranslation).not.toHaveBeenCalledWith(
      expect.objectContaining({ translatedText: 'stale-FIRST' }),
    )
    expect(mockSetTranslation).toHaveBeenCalledWith(
      expect.objectContaining({ translatedText: 'stale-SECOND' }),
    )
  })

  describe('cache buckets (FP-3.4: {text}|{target}|{has_context})', () => {
    it('keeps a paragraph-context translation separate from the word lookup', async () => {
      mockTranslateText.mockResolvedValue({ translated_text: 'مرحبا', source_language: 'en', target_language: 'ar' })
      const { result } = renderHook(() => useTranslationEnhanced())

      // Context lookup (has_context=true) is cached under a different key.
      await act(async () => { await result.current.translateWord('helloWorldCtx', { sentence: 'hello world' }) })
      expect(result.current.getCachedTranslation('helloWorldCtx', 'ar', true)).not.toBeNull()
      expect(result.current.getCachedTranslation('helloWorldCtx', 'ar', false)).toBeNull()
    })

    it('target language is part of the cache key', async () => {
      mockTranslateText.mockResolvedValue({ translated_text: 'hola', source_language: 'en', target_language: 'es' })
      const { result } = renderHook(() => useTranslationEnhanced())

      await act(async () => { await result.current.translateWord('helloEs', { targetLanguage: 'es' }) })

      expect(result.current.getCachedTranslation('helloEs', 'es', false)).not.toBeNull()
      expect(result.current.getCachedTranslation('helloEs', 'ar', false)).toBeNull()
    })
  })
})
