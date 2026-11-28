import type { HighlightAnchor, Note } from '@/lib/types/reader'

export interface HighlightRange {
  noteId: string
  start: number
  end: number
  color: string
}

export interface TextSegment {
  text: string
  range?: HighlightRange
}

export function hasHighlightAnchor(note: Note): note is Note & { anchor: HighlightAnchor } {
  const a = note.anchor
  return (
    !!a &&
    Number.isInteger(a.paragraph_index) &&
    a.paragraph_index >= 0 &&
    Number.isInteger(a.start_offset) &&
    Number.isInteger(a.end_offset) &&
    a.start_offset >= 0 &&
    a.end_offset > a.start_offset
  )
}

export function getParagraphHighlights(notes: Note[], paragraphIndex: number): HighlightRange[] {
  const ranges: HighlightRange[] = []
  for (const note of notes) {
    if (!hasHighlightAnchor(note)) continue
    if (note.anchor.paragraph_index !== paragraphIndex) continue
    ranges.push({
      noteId: note.id,
      start: Math.max(0, note.anchor.start_offset),
      end: note.anchor.end_offset,
      color: note.color,
    })
  }
  ranges.sort((a, b) => a.start - b.start || a.end - b.end)
  const resolved: HighlightRange[] = []
  let cursor = 0
  for (const range of ranges) {
    if (range.start < cursor) continue
    if (range.end <= range.start) continue
    resolved.push(range)
    cursor = range.end
  }
  return resolved
}

export function splitTextByHighlights(text: string, ranges: HighlightRange[]): TextSegment[] {
  if (!ranges.length) return text ? [{ text }] : []
  const segments: TextSegment[] = []
  let cursor = 0
  for (const range of ranges) {
    const end = Math.min(range.end, text.length)
    if (end <= cursor) continue
    const start = Math.max(cursor, range.start)
    if (start > cursor) segments.push({ text: text.slice(cursor, start) })
    segments.push({ text: text.slice(start, end), range: { ...range, start, end } })
    cursor = end
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor) })
  return segments
}
