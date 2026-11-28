import type { HighlightAnchor } from './reader'
import type { LanguageCode } from '@/lib/stores/language-store'

export type LearningStatus = 'new' | 'learning' | 'due' | 'difficult' | 'mastered'

export type SrsAnswer = 'again' | 'hard' | 'good' | 'easy'

export interface SrsData {
  easeFactor: number
  interval: number
  repetitions: number
  nextReview: string
  lastReview?: string
  lastAnswer?: SrsAnswer
}

export interface VocabularyWord {
  id: string
  userId: string
  word: string
  translation: string
  sourceLanguage: LanguageCode
  targetLanguage: LanguageCode

  bookId?: string
  bookTitle?: string
  sentence?: string
  paragraphIndex?: number
  page?: number
  anchor?: HighlightAnchor
  chapterTitle?: string

  status: LearningStatus
  difficulty: number

  phonetic?: string
  partOfSpeech?: string
  audioUrls?: {
    american?: string
    british?: string
    slow?: string
  }

  srs: SrsData

  createdAt: string
  updatedAt: string
  reviewCount: number
  correctCount: number
}

export interface VocabularyStats {
  total: number
  new: number
  learning: number
  due: number
  difficult: number
  mastered: number
  reviewedToday: number
  streak: number
}

export interface Definition {
  meaning: string
  context?: string
  examples?: string[]
}

export interface ExampleUsage {
  sentence: string
  translation?: string
}

export interface AlternativeMeaning {
  part_of_speech: string
  meaning: string
  context?: string
}

export interface TranslationPopupData {
  word: string
  translation: string
  sourceLanguage?: string
  targetLanguage?: string
  phonetic?: string
  partOfSpeech?: string
  definitions?: Definition[]
  examples?: ExampleUsage[]
  alternatives?: AlternativeMeaning[]
  difficulty?: number
  root?: string
  audioUrls?: {
    american?: string
    british?: string
    slow?: string
  }
}
