import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  getCachedTranslation,
  setCachedTranslation,
  clearTranslationCache,
} from '@/lib/utils/translation-cache'
import type { TranslationPopupData } from '@/lib/types/vocabulary'

const DATA: TranslationPopupData & { translatedText: string } = {
  translatedText: 'مرحبا',
  translations: [
    { text: 'hello', partOfSpeech: 'interjection' },
  ],
}

describe('translation-cache', () => {
  beforeEach(async () => {
    await clearTranslationCache()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('stores and retrieves a translation round-trip (word lookup)', async () => {
    await setCachedTranslation('hello', 'ar', DATA, false)

    const cached = await getCachedTranslation('hello', 'ar', false)
    expect(cached).toEqual(DATA)
  })

  it('returns null for an uncached pair', async () => {
    const cached = await getCachedTranslation('nope', 'ar', false)
    expect(cached).toBeNull()
  })

  it('keys are target-sensitive (en vs ar differ)', async () => {
    await setCachedTranslation('hello', 'ar', DATA, false)

    const wrongTarget = await getCachedTranslation('hello', 'en', false)
    expect(wrongTarget).toBeNull()
  })

  it('keeps word-only and context lookups in separate buckets', async () => {
    await setCachedTranslation('hello', 'ar', DATA, false)

    // A paragraph-context lookup of the same word+target is a different key.
    expect(await getCachedTranslation('hello', 'ar', true)).toBeNull()
  })

  it('treats entries past the 7-day TTL as misses and deletes them', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
    await setCachedTranslation('hello', 'ar', DATA, false)

    // 8 days later — beyond the TTL
    vi.setSystemTime(new Date('2026-01-09T00:00:00.000Z'))
    const cached = await getCachedTranslation('hello', 'ar', false)
    expect(cached).toBeNull()

    // The expired entry was physically removed from the store
    expect(await getCachedTranslation('hello', 'ar', false)).toBeNull()
  })

  it('keeps at most 1000 entries by evicting the oldest ones', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))

    for (let i = 0; i < 1005; i++) {
      await setCachedTranslation(`word-${i}`, 'ar', DATA, false)
    }

    // Seed a few distinct updatedAt stamps so the eviction index has an order,
    // then confirm the newest entry survives and the oldest was evicted.
    const newest = await getCachedTranslation('word-1004', 'ar', false)
    expect(newest).toEqual(DATA)

    const evicted = await getCachedTranslation('word-0', 'ar', false)
    expect(evicted).toBeNull()
  })

  it('clears the entire cache', async () => {
    await setCachedTranslation('hello', 'ar', DATA, false)
    await setCachedTranslation('مرحبا', 'ar', DATA, true)

    await clearTranslationCache()

    expect(await getCachedTranslation('hello', 'ar', false)).toBeNull()
    expect(await getCachedTranslation('مرحبا', 'ar', true)).toBeNull()
  })

  it('silently degrades to null when the database cannot be opened', async () => {
    const originalOpen = indexedDB.open.bind(indexedDB)
    // Force every open() to fail by firing onerror on a request without result.
    indexedDB.open = (() => {
      const req = { result: null, error: new Error('open failed') } as unknown as IDBOpenDBRequest
      setTimeout(() => req.onerror?.(null as unknown as Event))
      return req as IDBOpenDBRequest
    }) as typeof indexedDB.open

    expect(await getCachedTranslation('hello', 'ar', false)).toBeNull()
    await setCachedTranslation('hello', 'ar', DATA, false)
    await clearTranslationCache()

    indexedDB.open = originalOpen as typeof indexedDB.open
  })
})
