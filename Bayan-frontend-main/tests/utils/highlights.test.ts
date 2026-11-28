import { describe, it, expect } from 'vitest'
import type { Note } from '@/lib/types/reader'
import {
  getParagraphHighlights,
  hasHighlightAnchor,
  splitTextByHighlights,
} from '@/lib/utils/highlights'

function makeNote(overrides: Partial<Note> & { id: string }): Note {
  return {
    page: 1,
    quote: 'quote',
    color: '#f59e0b',
    createdAt: '',
    ...overrides,
  }
}

describe('hasHighlightAnchor', () => {
  it('returns true for a valid anchor', () => {
    const note = makeNote({ id: 'n1', anchor: { paragraph_index: 0, start_offset: 2, end_offset: 5 } })
    expect(hasHighlightAnchor(note)).toBe(true)
  })

  it('returns false when anchor is missing or invalid', () => {
    expect(hasHighlightAnchor(makeNote({ id: 'n1' }))).toBe(false)
    expect(
      hasHighlightAnchor(makeNote({ id: 'n1', anchor: { paragraph_index: -1, start_offset: 0, end_offset: 5 } })),
    ).toBe(false)
    expect(
      hasHighlightAnchor(makeNote({ id: 'n1', anchor: { paragraph_index: 0, start_offset: 3.5, end_offset: 5 } })),
    ).toBe(false)
    expect(
      hasHighlightAnchor(makeNote({ id: 'n1', anchor: { paragraph_index: 0, start_offset: 4, end_offset: 4 } })),
    ).toBe(false)
    expect(
      hasHighlightAnchor(makeNote({ id: 'n1', anchor: { paragraph_index: 0, start_offset: 6, end_offset: 4 } })),
    ).toBe(false)
  })
})

describe('getParagraphHighlights', () => {
  it('collects anchored notes for the requested paragraph only', () => {
    const notes = [
      makeNote({ id: 'a', anchor: { paragraph_index: 0, start_offset: 0, end_offset: 3 }, color: '#f59e0b' }),
      makeNote({ id: 'b', anchor: { paragraph_index: 1, start_offset: 2, end_offset: 6 }, color: '#22c55e' }),
      makeNote({ id: 'c' }),
    ]
    expect(getParagraphHighlights(notes, 0)).toEqual([
      { noteId: 'a', start: 0, end: 3, color: '#f59e0b' },
    ])
    expect(getParagraphHighlights(notes, 1)).toEqual([
      { noteId: 'b', start: 2, end: 6, color: '#22c55e' },
    ])
    expect(getParagraphHighlights(notes, 2)).toEqual([])
  })

  it('sorts ranges by start offset', () => {
    const notes = [
      makeNote({ id: 'late', anchor: { paragraph_index: 0, start_offset: 10, end_offset: 14 }, color: '#22c55e' }),
      makeNote({ id: 'early', anchor: { paragraph_index: 0, start_offset: 2, end_offset: 6 }, color: '#f59e0b' }),
    ]
    const ranges = getParagraphHighlights(notes, 0)
    expect(ranges.map((r) => r.noteId)).toEqual(['early', 'late'])
  })

  it('drops overlapping ranges keeping the earlier one', () => {
    const notes = [
      makeNote({ id: 'first', anchor: { paragraph_index: 0, start_offset: 0, end_offset: 10 }, color: '#f59e0b' }),
      makeNote({ id: 'overlap', anchor: { paragraph_index: 0, start_offset: 8, end_offset: 16 }, color: '#22c55e' }),
      makeNote({ id: 'after', anchor: { paragraph_index: 0, start_offset: 18, end_offset: 20 }, color: '#38bdf8' }),
    ]
    const ranges = getParagraphHighlights(notes, 0)
    expect(ranges.map((r) => r.noteId)).toEqual(['first', 'after'])
  })

  it('ignores notes with invalid anchors', () => {
    const notes = [makeNote({ id: 'bad', anchor: { paragraph_index: 0, start_offset: 5, end_offset: 2 } })]
    expect(getParagraphHighlights(notes, 0)).toEqual([])
  })
})

describe('splitTextByHighlights', () => {
  it('returns the whole text as one segment without ranges', () => {
    expect(splitTextByHighlights('Hello world', [])).toEqual([{ text: 'Hello world' }])
  })

  it('splits text around a highlighted range', () => {
    const range = { noteId: 'n1', start: 6, end: 11, color: '#f59e0b' }
    const segments = splitTextByHighlights('Hello world', [range])
    expect(segments).toEqual([
      { text: 'Hello ' },
      { text: 'world', range },
    ])
  })

  it('clips ranges that extend past the text length', () => {
    const range = { noteId: 'n1', start: 6, end: 500, color: '#f59e0b' }
    const segments = splitTextByHighlights('Hello world', [range])
    expect(segments).toEqual([
      { text: 'Hello ' },
      { text: 'world', range: { ...range, end: 11 } },
    ])
  })

  it('handles adjacent and out-of-order-safe contiguous ranges', () => {
    const first = { noteId: 'n1', start: 0, end: 3, color: '#f59e0b' }
    const second = { noteId: 'n2', start: 3, end: 7, color: '#22c55e' }
    const segments = splitTextByHighlights('ABCDEFGH', [first, second])
    expect(segments).toEqual([
      { text: 'ABC', range: first },
      { text: 'DEFG', range: second },
      { text: 'H' },
    ])
  })

  it('works on Arabic (RTL) text using logical offsets', () => {
    const text = 'الفقه الإسلامي'
    const range = { noteId: 'n1', start: 6, end: 14, color: '#f59e0b' }
    const segments = splitTextByHighlights(text, [range])
    expect(segments[0].text).toBe('الفقه ')
    expect(segments[1].text).toBe('الإسلامي')
    expect(text.slice(range.start, range.end)).toBe('الإسلامي')
  })

  it('returns no segments for empty text', () => {
    expect(splitTextByHighlights('', [])).toEqual([])
  })
})
