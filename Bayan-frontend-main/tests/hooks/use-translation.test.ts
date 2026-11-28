import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useReaderStore } from '@/lib/stores/reader-store'

const translateText = vi.fn()

vi.mock('@/lib/api/reader', () => ({
  readerApi: {
    translateText: (...args: unknown[]) => translateText(...args),
  },
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ language: 'en' }),
}))

import { useTranslation } from '@/lib/hooks/use-translation'

function resetTranslation() {
  useReaderStore.setState({
    translation: { selectedText: '', translatedText: '', isTranslating: false, error: null },
  })
}

describe('useTranslation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetTranslation()
  })

  it('translates text into the app language and stores the result', async () => {
    translateText.mockResolvedValue({ translated_text: 'Hello' })
    const { result } = renderHook(() => useTranslation())

    await act(async () => {
      await result.current.translateText('مرحبا')
    })

    expect(translateText).toHaveBeenCalledWith('مرحبا', 'en', undefined)
    expect(result.current.translatedText).toBe('Hello')
    expect(result.current.isTranslating).toBe(false)
  })

  it('passes an explicit source language when provided', async () => {
    translateText.mockResolvedValue({ translated_text: 'Hello' })
    const { result } = renderHook(() => useTranslation())

    await act(async () => {
      await result.current.translateText('مرحبا', 'fr', 'ar')
    })

    expect(translateText).toHaveBeenCalledWith('مرحبا', 'fr', 'ar')
  })

  it('separates cache entries by source language (M-20)', async () => {
    translateText.mockResolvedValue({ translated_text: 'مرحبا' })
    const { result } = renderHook(() => useTranslation())

    await act(async () => {
      await result.current.translateText('bonjour', 'ar', 'fr')
      await result.current.translateText('bonjour', 'ar', 'en')
    })

    expect(translateText).toHaveBeenCalledTimes(2)

    await act(async () => {
      await result.current.translateText('bonjour', 'ar', 'en')
    })
    expect(translateText).toHaveBeenCalledTimes(2)
  })

  it('serves repeated lookups from the in-memory cache without re-fetching', async () => {
    translateText.mockResolvedValue({ translated_text: 'Hello' })
    const { result } = renderHook(() => useTranslation())

    await act(async () => {
      await result.current.translateText('كتاب جديد', 'en')
    })
    await act(async () => {
      await result.current.translateText('كتاب جديد', 'en')
    })

    expect(translateText).toHaveBeenCalledTimes(1)
    expect(result.current.translatedText).toBe('Hello')
  })

  it('clears the error and marks isTranslating while a fresh lookups runs', async () => {
    let resolveTranslation: (v: { translated_text: string }) => void
    translateText.mockReturnValue(new Promise((resolve) => { resolveTranslation = resolve }))

    const { result } = renderHook(() => useTranslation())
    let pending: Promise<void>
    act(() => {
      pending = result.current.translateText('أهلا', 'en')
    })

    expect(result.current.isTranslating).toBe(true)

    await act(async () => {
      resolveTranslation!({ translated_text: 'Hello' })
      await pending!
    })
    expect(result.current.isTranslating).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it('records a translation_error when the API call fails', async () => {
    translateText.mockRejectedValue(new Error('down'))
    const { result } = renderHook(() => useTranslation())

    await act(async () => {
      await result.current.translateText('صباح الخير', 'en')
    })

    expect(result.current.error).toBe('translation_error')
    expect(result.current.isTranslating).toBe(false)
  })

  it('clearTranslation resets the panel state', async () => {
    translateText.mockResolvedValue({ translated_text: 'Hello' })
    const { result } = renderHook(() => useTranslation())

    await act(async () => {
      await result.current.translateText('مساء الخير', 'en')
    })
    expect(result.current.translatedText).toBe('Hello')

    act(() => result.current.clearTranslation())
    expect(result.current.translatedText).toBe('')
    expect(result.current.selectedText).toBe('')
    expect(result.current.error).toBeNull()
  })
})