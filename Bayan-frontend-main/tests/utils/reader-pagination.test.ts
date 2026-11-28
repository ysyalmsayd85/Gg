import { describe, it, expect } from 'vitest'
import {
  computeVisibleParagraph,
  firstParagraphIndexForPage,
  shouldVirtualizeParagraphs,
  VIRTUALIZATION_THRESHOLD,
} from '@/lib/utils/reader-pagination'

describe('computeVisibleParagraph', () => {
  it('returns 0 for empty content', () => {
    expect(computeVisibleParagraph(100, 1000, 500, 0)).toBe(0)
  })

  it('returns 0 when the content does not scroll', () => {
    expect(computeVisibleParagraph(0, 500, 500, 10)).toBe(0)
    expect(computeVisibleParagraph(200, 400, 500, 10)).toBe(0)
  })

  it('maps the scroll fraction onto the paragraph range', () => {
    // fraction 0.5 of 10 paragraphs → index 5
    expect(computeVisibleParagraph(250, 1000, 500, 10)).toBe(5)
    // fraction 0 → first paragraph
    expect(computeVisibleParagraph(0, 1000, 500, 10)).toBe(0)
    // fraction 1 → last paragraph
    expect(computeVisibleParagraph(500, 1000, 500, 10)).toBe(9)
  })

  it('clamps out-of-range scroll offsets', () => {
    expect(computeVisibleParagraph(-50, 1000, 500, 10)).toBe(0)
    expect(computeVisibleParagraph(9999, 1000, 500, 10)).toBe(9)
  })

  it('never exceeds the last paragraph index', () => {
    expect(computeVisibleParagraph(500, 1000, 500, 3)).toBe(2)
  })
})

describe('firstParagraphIndexForPage', () => {
  const pages = [1, 1, 1, 2, 2, 3]

  it('returns the first paragraph belonging to the page', () => {
    expect(firstParagraphIndexForPage(pages, 1)).toBe(0)
    expect(firstParagraphIndexForPage(pages, 2)).toBe(3)
    expect(firstParagraphIndexForPage(pages, 3)).toBe(5)
  })

  it('returns -1 for pages beyond the content', () => {
    expect(firstParagraphIndexForPage(pages, 4)).toBe(-1)
  })

  it('handles empty page data', () => {
    expect(firstParagraphIndexForPage([], 1)).toBe(-1)
  })
})

describe('shouldVirtualizeParagraphs', () => {
  it('keeps small and threshold-sized books inline', () => {
    expect(shouldVirtualizeParagraphs(0)).toBe(false)
    expect(shouldVirtualizeParagraphs(1)).toBe(false)
    expect(shouldVirtualizeParagraphs(VIRTUALIZATION_THRESHOLD)).toBe(false)
  })

  it('windows books above the threshold', () => {
    expect(shouldVirtualizeParagraphs(VIRTUALIZATION_THRESHOLD + 1)).toBe(true)
    expect(shouldVirtualizeParagraphs(2000)).toBe(true)
  })
})
