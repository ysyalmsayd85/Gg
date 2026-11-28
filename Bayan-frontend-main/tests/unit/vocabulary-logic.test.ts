import { describe, it, expect } from 'vitest'
import {
  calculateSrsReview,
  computeStatus,
  isDueForReview,
  DEFAULT_SRS,
} from '@/lib/utils/srs'
import {
  splitIntoWords,
  isWordLikeSegment,
  getWordAtOffset,
  stripLeadingTrailingPunctuation,
} from '@/lib/utils/word-boundaries'
import { extractSentence, extractSentenceFromSelection } from '@/lib/utils/sentence-extraction'

const baseSrs = { easeFactor: 2.5, interval: 0, repetitions: 0, nextReview: new Date().toISOString() }

describe('calculateSrsReview (SM-2)', () => {
  it('resets interval and repetitions on "again"', () => {
    const next = calculateSrsReview({ ...baseSrs, repetitions: 3, interval: 10 }, 'again')
    expect(next.repetitions).toBe(0)
    expect(next.interval).toBe(1)
    expect(next.easeFactor).toBeCloseTo(2.3)
    expect(next.lastAnswer).toBe('again')
  })

  it('first "good" gives interval 1, second gives 6', () => {
    const first = calculateSrsReview(baseSrs, 'good')
    expect(first.interval).toBe(1)
    expect(first.repetitions).toBe(1)
    const second = calculateSrsReview({ ...first, nextReview: new Date().toISOString() }, 'good')
    expect(second.interval).toBe(6)
    expect(second.repetitions).toBe(2)
  })

  it('first "easy" jumps to interval 4 and boosts ease factor', () => {
    const next = calculateSrsReview(baseSrs, 'easy')
    expect(next.interval).toBe(4)
    expect(next.easeFactor).toBeCloseTo(2.65)
  })

  it('never lets ease factor drop below 1.3', () => {
    let srs = { ...baseSrs }
    for (let i = 0; i < 10; i++) {
      srs = calculateSrsReview({ ...srs, interval: 5, repetitions: 5 }, 'again')
    }
    expect(srs.easeFactor).toBeGreaterThanOrEqual(1.3)
  })

  it('schedules nextReview in the future for positive answers', () => {
    const next = calculateSrsReview({ ...baseSrs, interval: 10 }, 'good')
    expect(new Date(next.nextReview).getTime()).toBeGreaterThan(Date.now())
  })
})

describe('computeStatus', () => {
  it('keeps brand-new words as "new"', () => {
    expect(computeStatus(baseSrs, 'new')).toBe('new')
  })

  it('marks low ease factor words as "difficult"', () => {
    expect(computeStatus({ ...baseSrs, easeFactor: 1.5, repetitions: 4, interval: 20 }, 'learning')).toBe('difficult')
  })

  it('marks well-reviewed words as "mastered"', () => {
    expect(computeStatus({ ...baseSrs, repetitions: 5, interval: 30 }, 'learning')).toBe('mastered')
  })

  it('marks overdue words as "due"', () => {
    const overdue = { ...baseSrs, repetitions: 2, interval: 5, nextReview: new Date(Date.now() - 1000).toISOString() }
    expect(computeStatus(overdue, 'learning')).toBe('due')
  })
})

describe('isDueForReview', () => {
  it('is true for past nextReview', () => {
    expect(isDueForReview({ ...baseSrs, nextReview: new Date(Date.now() - 1).toISOString() })).toBe(true)
  })
  it('is false for future nextReview', () => {
    expect(isDueForReview({ ...baseSrs, nextReview: new Date(Date.now() + 100000).toISOString() })).toBe(false)
  })
})

describe('splitIntoWords', () => {
  it('splits on whitespace keeping separators', () => {
    expect(splitIntoWords('Paragraph 1')).toEqual(['Paragraph', ' ', '1'])
  })
  it('returns an empty array for empty input', () => {
    expect(splitIntoWords('')).toEqual([])
  })
  it('handles CJK by character groups', () => {
    const parts = splitIntoWords('你好world', 'zh')
    expect(parts.join('')).toBe('你好world')
  })
})

describe('isWordLikeSegment', () => {
  it('treats whitespace as non-word', () => {
    expect(isWordLikeSegment(' ')).toBe(false)
    expect(isWordLikeSegment('Paragraph')).toBe(true)
  })
})

describe('getWordAtOffset', () => {
  it('extracts the word surrounding an offset', () => {
    expect(getWordAtOffset('hello world', 2)).toEqual({ word: 'hello', start: 0, end: 5 })
    expect(getWordAtOffset('hello world', 8)).toEqual({ word: 'world', start: 6, end: 11 })
  })
  it('returns null on whitespace or out-of-range', () => {
    expect(getWordAtOffset('hello world', 5)).toBeNull()
  })
})

describe('stripLeadingTrailingPunctuation', () => {
  it('removes surrounding punctuation', () => {
    expect(stripLeadingTrailingPunctuation('"(word)"')).toBe('word')
    expect(stripLeadingTrailingPunctuation('…word…')).toBe('word')
  })
})

describe('sentence extraction', () => {
  it('extracts the sentence containing the selection', () => {
    const para = 'First sentence. Second sentence here. Third one.'
    expect(extractSentenceFromSelection(para, 'here')).toBe('Second sentence here.')
  })
  it('extracts by explicit offsets', () => {
    const para = 'Hello world. Foo bar.'
    expect(extractSentence(para, 0, 11)).toBe('Hello world.')
  })
  it('falls back to the whole paragraph when not found', () => {
    expect(extractSentenceFromSelection('No terminators', 'missing')).toBe('No terminators')
  })
  it('handles Arabic/Urdu terminators', () => {
    const para = 'الجملة الأولى۔ الجملة الثانية هنا۔'
    expect(extractSentenceFromSelection(para, 'الجملة الثانية')).toBe('الجملة الثانية هنا۔')
  })
})

describe('DEFAULT_SRS', () => {
  it('has a future nextReview and default ease factor', () => {
    expect(DEFAULT_SRS.easeFactor).toBe(2.5)
    expect(new Date(DEFAULT_SRS.nextReview).getTime()).toBeGreaterThanOrEqual(Date.now() - 1000)
  })
})
