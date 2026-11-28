import { describe, it, expect, vi, beforeEach } from 'vitest'

const getMock = vi.fn()
const postMock = vi.fn()
const deleteMock = vi.fn()
const patchMock = vi.fn()

vi.mock('@/lib/api/client', () => ({
  default: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
    patch: (...args: unknown[]) => patchMock(...args),
  },
}))

import { vocabularyApi } from '@/lib/api/vocabulary'

const rawWord = {
  id: 'abc',
  user_id: 'u1',
  word: 'hello',
  translation: 'مرحبا',
  source_language: 'en',
  target_language: 'ar',
  book_id: 42,
  book_title: 'Test Book',
  sentence: 'hello world',
  paragraph_index: 3,
  page: 7,
  anchor: { paragraph_index: 3, start_offset: 0, end_offset: 5 },
  chapter_title: 'Ch 1',
  status: 'learning',
  difficulty: 2,
  phonetic: '/həˈloʊ/',
  part_of_speech: 'noun',
  audio_urls: { american: 'a.mp3', british: 'b.mp3', slow: 's.mp3' },
  srs: {
    ease_factor: 2.5,
    interval: 6,
    repetitions: 2,
    next_review: '2030-01-01T00:00:00.000Z',
    last_review: '2029-12-01T00:00:00.000Z',
    last_answer: 'good',
  },
  created_at: '2029-11-01T00:00:00.000Z',
  updated_at: '2029-12-01T00:00:00.000Z',
  review_count: 2,
  correct_count: 2,
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('vocabularyApi.mapWord', () => {
  it('maps snake_case backend fields to camelCase VocabularyWord', async () => {
    getMock.mockResolvedValue({
      data: { words: [rawWord], total: 1, stats: { total: 1, new: 0, learning: 1, due: 0, difficult: 0, mastered: 0, reviewedToday: 0, streak: 0 } },
    })
    const result = await vocabularyApi.listWords()
    const w = result.words[0]
    expect(w.id).toBe('abc')
    expect(w.userId).toBe('u1')
    expect(w.sourceLanguage).toBe('en')
    expect(w.targetLanguage).toBe('ar')
    expect(w.bookId).toBe('42')
    expect(w.bookTitle).toBe('Test Book')
    expect(w.paragraphIndex).toBe(3)
    expect(w.page).toBe(7)
    expect(w.chapterTitle).toBe('Ch 1')
    expect(w.status).toBe('learning')
    expect(w.partOfSpeech).toBe('noun')
    expect(w.audioUrls).toEqual({ american: 'a.mp3', british: 'b.mp3', slow: 's.mp3' })
    expect(w.srs.easeFactor).toBe(2.5)
    expect(w.srs.nextReview).toBe('2030-01-01T00:00:00.000Z')
    expect(w.createdAt).toBe('2029-11-01T00:00:00.000Z')
    expect(w.reviewCount).toBe(2)
    expect(w.correctCount).toBe(2)
  })

  it('sends snake_case payload when saving a word', async () => {
    postMock.mockResolvedValue({ data: rawWord })
    await vocabularyApi.saveWord({
      word: 'hello',
      translation: 'مرحبا',
      sourceLanguage: 'en',
      targetLanguage: 'ar',
      bookId: '42',
      bookTitle: 'Test Book',
    })
    expect(postMock).toHaveBeenCalledWith(
      '/vocabulary',
      expect.objectContaining({
        word: 'hello',
        source_language: 'en',
        target_language: 'ar',
        book_id: '42',
        book_title: 'Test Book',
      }),
    )
  })

  it('saves a word with full metadata fields', async () => {
    postMock.mockResolvedValue({ data: rawWord })
    await vocabularyApi.saveWord({
      word: 'hello',
      translation: 'مرحبا',
      sourceLanguage: 'en',
      targetLanguage: 'ar',
      bookId: '42',
      sentence: 'hello world',
      paragraphIndex: 3,
      page: 7,
      anchor: { paragraph_index: 3, start_offset: 0, end_offset: 5 },
      chapterTitle: 'Ch 1',
      phonetic: '/həˈloʊ/',
      partOfSpeech: 'noun',
    })
    expect(postMock).toHaveBeenCalledWith(
      '/vocabulary',
      expect.objectContaining({
        sentence: 'hello world',
        paragraph_index: 3,
        page: 7,
        anchor: { paragraph_index: 3, start_offset: 0, end_offset: 5 },
        chapter_title: 'Ch 1',
        phonetic: '/həˈloʊ/',
        part_of_speech: 'noun',
      }),
    )
  })

  it('getWord fetches and maps a single word', async () => {
    getMock.mockResolvedValue({ data: rawWord })
    const result = await vocabularyApi.getWord('abc')
    expect(getMock).toHaveBeenCalledWith('/vocabulary/abc')
    expect(result.id).toBe('abc')
  })

  it('updateWord sends only the provided srs fields', async () => {
    patchMock.mockResolvedValue({ data: rawWord })
    await vocabularyApi.updateWord('abc', {
      status: 'mastered',
      difficulty: 5,
      sentence: 'new sentence',
      srs: { easeFactor: 2.7, interval: 12, repetitions: 3, nextReview: '2030-01-01T00:00:00Z', lastReview: '2029-12-01T00:00:00Z', lastAnswer: 'easy' },
    })
    expect(patchMock).toHaveBeenCalledWith(
      '/vocabulary/abc',
      expect.objectContaining({
        status: 'mastered',
        difficulty: 5,
        sentence: 'new sentence',
        srs: {
          ease_factor: 2.7,
          interval: 12,
          repetitions: 3,
          next_review: '2030-01-01T00:00:00Z',
          last_review: '2029-12-01T00:00:00Z',
          last_answer: 'easy',
        },
      }),
    )
  })

  it('updateWord skips the srs object when not provided', async () => {
    patchMock.mockResolvedValue({ data: rawWord })
    await vocabularyApi.updateWord('abc', { difficulty: 2 })
    expect(patchMock).toHaveBeenCalledWith('/vocabulary/abc', { difficulty: 2 })
  })

  it('deleteWord calls DELETE', async () => {
    deleteMock.mockResolvedValue({ data: {} })
    await vocabularyApi.deleteWord('abc')
    expect(deleteMock).toHaveBeenCalledWith('/vocabulary/abc')
  })

  it('getStats returns stats', async () => {
    const stats = { total: 3, new: 1, learning: 1, due: 1, difficult: 0, mastered: 0, reviewedToday: 1, streak: 2 }
    getMock.mockResolvedValue({ data: stats })
    expect(await vocabularyApi.getStats()).toEqual(stats)
    expect(getMock).toHaveBeenCalledWith('/vocabulary/stats')
  })

  it('getDueWords maps raw words and forwards the limit param', async () => {
    getMock.mockResolvedValue({ data: { words: [rawWord] } })
    const result = await vocabularyApi.getDueWords(5)
    expect(getMock).toHaveBeenCalledWith('/vocabulary/review/due', { params: { limit: 5 } })
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('abc')
  })

  it('submitReview posts the answer and maps snake_case response fields', async () => {
    postMock.mockResolvedValue({ data: { next_review: '2030-01-01T00:00:00Z', interval: 6, ease_factor: 2.5 } })
    const result = await vocabularyApi.submitReview('abc', 'good')
    expect(postMock).toHaveBeenCalledWith('/vocabulary/review', { word_id: 'abc', answer: 'good' })
    expect(result).toEqual({ nextReview: '2030-01-01T00:00:00Z', interval: 6, easeFactor: 2.5 })
  })

  it('listWords builds query params from the provided filters', async () => {
    getMock.mockResolvedValue({
      data: { words: [rawWord], total: 1, stats: { total: 1, new: 0, learning: 1, due: 0, difficult: 0, mastered: 0, reviewedToday: 0, streak: 0 } },
    })
    await vocabularyApi.listWords({ status: 'learning', bookId: 'b1', language: 'ar', search: 'hel', sort: 'date', page: 2, limit: 10 })
    const [, { params }] = getMock.mock.calls[0] as [unknown, { params: URLSearchParams }]
    expect(params.toString()).toBe('status=learning&bookId=b1&language=ar&search=hel&sort=date&page=2&limit=10')
  })
})
