import type { SrsData, SrsAnswer, LearningStatus } from '@/lib/types/vocabulary'

export function calculateSrsReview(srs: SrsData, answer: SrsAnswer): SrsData {
  let { easeFactor, interval, repetitions } = srs

  switch (answer) {
    case 'again':
      repetitions = 0
      interval = 1
      easeFactor = Math.max(1.3, easeFactor - 0.2)
      break
    case 'hard':
      repetitions += 1
      interval = Math.max(1, Math.ceil(interval * 1.2))
      easeFactor = Math.max(1.3, easeFactor - 0.15)
      break
    case 'good':
      repetitions += 1
      if (repetitions === 1) interval = 1
      else if (repetitions === 2) interval = 6
      else interval = Math.ceil(interval * easeFactor)
      break
    case 'easy':
      repetitions += 1
      if (repetitions === 1) interval = 4
      else interval = Math.ceil(interval * easeFactor * 1.3)
      easeFactor = easeFactor + 0.15
      break
  }

  const nextReview = new Date()
  nextReview.setDate(nextReview.getDate() + interval)

  return {
    easeFactor,
    interval,
    repetitions,
    nextReview: nextReview.toISOString(),
    lastReview: new Date().toISOString(),
    lastAnswer: answer,
  }
}

export function computeStatus(
  srs: SrsData,
  currentStatus: LearningStatus,
): LearningStatus {
  if (currentStatus === 'new' && srs.repetitions === 0) return 'new'
  if (srs.easeFactor < 1.8) return 'difficult'
  if (srs.repetitions >= 5 && srs.interval >= 30) return 'mastered'
  if (new Date(srs.nextReview).getTime() <= Date.now()) return 'due'
  return 'learning'
}

export function isDueForReview(srs: SrsData): boolean {
  return new Date(srs.nextReview).getTime() <= Date.now()
}

export const DEFAULT_SRS: SrsData = {
  easeFactor: 2.5,
  interval: 0,
  repetitions: 0,
  nextReview: new Date().toISOString(),
}
