'use client'

import apiClient from './client'
import type { VocabularyWord, VocabularyStats, SrsData, SrsAnswer, LearningStatus } from '@/lib/types/vocabulary'
import type { HighlightAnchor } from '@/lib/types/reader'
import type { LanguageCode } from '@/lib/stores/language-store'

// Backend responses use snake_case (consistent with the rest of the API client).
type RawVocabularyWord = {
  id: string | number
  user_id: string | number
  word: string
  translation: string
  source_language: string
  target_language: string
  book_id?: string | number
  book_title?: string
  sentence?: string
  paragraph_index?: number
  page?: number
  anchor?: HighlightAnchor
  chapter_title?: string
  status: string
  difficulty: number
  phonetic?: string
  part_of_speech?: string
  audio_urls?: { american?: string; british?: string; slow?: string }
  srs: {
    ease_factor: number
    interval: number
    repetitions: number
    next_review: string
    last_review?: string
    last_answer?: SrsAnswer
  }
  created_at: string
  updated_at: string
  review_count: number
  correct_count: number
}

function mapWord(raw: RawVocabularyWord): VocabularyWord {
  return {
    id: String(raw.id),
    userId: String(raw.user_id),
    word: raw.word,
    translation: raw.translation,
    sourceLanguage: raw.source_language as LanguageCode,
    targetLanguage: raw.target_language as LanguageCode,
    bookId: raw.book_id != null ? String(raw.book_id) : undefined,
    bookTitle: raw.book_title,
    sentence: raw.sentence,
    paragraphIndex: raw.paragraph_index,
    page: raw.page,
    anchor: raw.anchor,
    chapterTitle: raw.chapter_title,
    status: raw.status as LearningStatus,
    difficulty: raw.difficulty,
    phonetic: raw.phonetic,
    partOfSpeech: raw.part_of_speech,
    audioUrls: raw.audio_urls,
    srs: {
      easeFactor: raw.srs.ease_factor,
      interval: raw.srs.interval,
      repetitions: raw.srs.repetitions,
      nextReview: raw.srs.next_review,
      lastReview: raw.srs.last_review,
      lastAnswer: raw.srs.last_answer,
    },
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    reviewCount: raw.review_count,
    correctCount: raw.correct_count,
  }
}

interface SaveWordRequest {
  word: string
  translation: string
  sourceLanguage: string
  targetLanguage: string
  bookId?: string
  bookTitle?: string
  sentence?: string
  paragraphIndex?: number
  page?: number
  anchor?: HighlightAnchor
  chapterTitle?: string
  phonetic?: string
  partOfSpeech?: string
}

interface ListParams {
  status?: string
  bookId?: string
  language?: string
  search?: string
  sort?: string
  page?: number
  limit?: number
}

interface ListResponse {
  words: VocabularyWord[]
  total: number
  stats: VocabularyStats
}

async function saveWord(data: SaveWordRequest): Promise<VocabularyWord> {
  const response = await apiClient.post<RawVocabularyWord>('/vocabulary', {
    word: data.word,
    translation: data.translation,
    source_language: data.sourceLanguage,
    target_language: data.targetLanguage,
    book_id: data.bookId,
    book_title: data.bookTitle,
    sentence: data.sentence,
    paragraph_index: data.paragraphIndex,
    page: data.page,
    anchor: data.anchor,
    chapter_title: data.chapterTitle,
    phonetic: data.phonetic,
    part_of_speech: data.partOfSpeech,
  })
  return mapWord(response.data)
}

async function listWords(params: ListParams = {}): Promise<ListResponse> {
  const searchParams = new URLSearchParams()
  if (params.status) searchParams.set('status', params.status)
  if (params.bookId) searchParams.set('bookId', params.bookId)
  if (params.language) searchParams.set('language', params.language)
  if (params.search) searchParams.set('search', params.search)
  if (params.sort) searchParams.set('sort', params.sort)
  if (params.page) searchParams.set('page', String(params.page))
  if (params.limit) searchParams.set('limit', String(params.limit))

  const response = await apiClient.get<{
    words: RawVocabularyWord[]
    total: number
    stats: VocabularyStats
  }>('/vocabulary', { params: searchParams })
  return {
    words: response.data.words.map(mapWord),
    total: response.data.total,
    stats: response.data.stats,
  }
}

async function getWord(id: string): Promise<VocabularyWord> {
  const response = await apiClient.get<RawVocabularyWord>(`/vocabulary/${id}`)
  return mapWord(response.data)
}

async function updateWord(id: string, patch: { status?: string; difficulty?: number; srs?: Partial<SrsData>; sentence?: string }): Promise<VocabularyWord> {
  const payload: Record<string, unknown> = {}
  if (patch.status) payload.status = patch.status
  if (patch.difficulty !== undefined) payload.difficulty = patch.difficulty
  if (patch.sentence !== undefined) payload.sentence = patch.sentence
  if (patch.srs) {
    const srs: Record<string, unknown> = {}
    if (patch.srs.easeFactor !== undefined) srs.ease_factor = patch.srs.easeFactor
    if (patch.srs.interval !== undefined) srs.interval = patch.srs.interval
    if (patch.srs.repetitions !== undefined) srs.repetitions = patch.srs.repetitions
    if (patch.srs.nextReview) srs.next_review = patch.srs.nextReview
    if (patch.srs.lastReview) srs.last_review = patch.srs.lastReview
    if (patch.srs.lastAnswer) srs.last_answer = patch.srs.lastAnswer
    payload.srs = srs
  }
  const response = await apiClient.patch<RawVocabularyWord>(`/vocabulary/${id}`, payload)
  return mapWord(response.data)
}

async function deleteWord(id: string): Promise<void> {
  await apiClient.delete(`/vocabulary/${id}`)
}

async function getStats(): Promise<VocabularyStats> {
  const response = await apiClient.get<VocabularyStats>('/vocabulary/stats')
  return response.data
}

async function getDueWords(limit = 20): Promise<VocabularyWord[]> {
  const response = await apiClient.get<{ words: RawVocabularyWord[] }>('/vocabulary/review/due', {
    params: { limit },
  })
  return response.data.words.map(mapWord)
}

async function submitReview(wordId: string, answer: SrsAnswer): Promise<{ nextReview: string; interval: number; easeFactor: number }> {
  const response = await apiClient.post<{
    next_review: string
    interval: number
    ease_factor: number
  }>('/vocabulary/review', { word_id: wordId, answer })
  return {
    nextReview: response.data.next_review,
    interval: response.data.interval,
    easeFactor: response.data.ease_factor,
  }
}

export const vocabularyApi = {
  saveWord,
  listWords,
  getWord,
  updateWord,
  deleteWord,
  getStats,
  getDueWords,
  submitReview,
}
