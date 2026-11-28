import { describe, it, expect, beforeEach } from 'vitest'
import { isSelectionConfinedTo, resolveWordTap, isTapGesture } from '@/lib/utils/reader-selection'

/**
 * D11 — the reader used to disambiguate "tap on one word" from "user dragged a
 * selection" by comparing `selection.toString().trim()` with the tapped word.
 * These tests pin the structural test that replaced it, and in particular the
 * case the string comparison got wrong.
 *
 * jsdom does not implement `Selection.toString()`, so selections are modelled
 * over a real `Range` and the text is taken from `Range.toString()`, which jsdom
 * does implement. Containment is therefore always evaluated against genuine DOM
 * boundary nodes.
 */
describe('reader-selection: tap vs. real selection (D11)', () => {
  let host: HTMLDivElement

  beforeEach(() => {
    document.body.innerHTML = ''
    host = document.createElement('div')
    document.body.appendChild(host)
  })

  function buildParagraph(): { p: HTMLParagraphElement; a: HTMLSpanElement; b: HTMLSpanElement } {
    // Two words with the whitespace a real paragraph render puts between
    // segments, so a drag across the line break has something to select.
    host.innerHTML =
      '<p data-paragraph-index="0">' +
      '<span data-word-index="0">graph</span>\n   ' +
      '<span data-word-index="1">next</span>' +
      '</p>'
    const p = host.querySelector('p')!
    return {
      p,
      a: p.querySelector('[data-word-index="0"]') as HTMLSpanElement,
      b: p.querySelector('[data-word-index="1"]') as HTMLSpanElement,
    }
  }

  function selectionFor(range: Range): Selection {
    return {
      isCollapsed: range.collapsed,
      rangeCount: 1,
      toString: () => range.toString(),
      getRangeAt: () => range,
      removeAllRanges: () => {},
    } as unknown as Selection
  }

  it('treats a selection fully inside one word span as a word tap', () => {
    const { a } = buildParagraph()
    const range = document.createRange()
    range.setStart(a.firstChild as Text, 0)
    range.setEnd(a.firstChild as Text, 5)

    expect(isSelectionConfinedTo(range, a)).toBe(true)
    expect(resolveWordTap(selectionFor(range), a)).toBe('graph')
  })

  it('D11: a drag across a line break is not confined to the word it started in', () => {
    // The user presses at the start of "graph" and drags across the line break,
    // releasing over "next". The selected text trims to exactly "graph" — the
    // word itself — so any test that only compares strings reads this as a tap
    // on "graph". The structural test sees the release point outside the span
    // and correctly keeps it as a selection.
    const { a, b } = buildParagraph()
    const range = document.createRange()
    range.setStart(a.firstChild as Text, 0)
    range.setEnd(b.firstChild as Text, 0)

    // Precondition: the trimmed text is indistinguishable from a tap on "graph".
    expect(range.toString().trim()).toBe('graph')

    expect(isSelectionConfinedTo(range, a)).toBe(false)
    expect(resolveWordTap(selectionFor(range), a)).toBeNull()
  })

  it('rejects a multi-word selection made inside one paragraph', () => {
    const { a, b } = buildParagraph()
    const range = document.createRange()
    range.selectNodeContents(a)
    range.setEnd(b.firstChild as Text, 4)

    expect(isSelectionConfinedTo(range, a)).toBe(false)
    expect(resolveWordTap(selectionFor(range), a)).toBeNull()
  })

  it('rejects a selection that starts in an earlier word', () => {
    // Needs a node that genuinely precedes the tapped span in document order.
    host.innerHTML =
      '<p>' +
      '<span data-word-index="0">the</span> ' +
      '<span data-word-index="1">graph</span> ' +
      '<span data-word-index="2">next</span>' +
      '</p>'
    const p = host.querySelector('p')!
    const a = p.querySelector('[data-word-index="1"]')!
    const range = document.createRange()
    range.setStart(p.querySelector('[data-word-index="0"]')!.firstChild as Text, 1)
    range.setEnd(a.firstChild as Text, 2)

    expect(isSelectionConfinedTo(range, a)).toBe(false)
    expect(resolveWordTap(selectionFor(range), a)).toBeNull()
  })

  it('accepts a selection anchored at offset 0 of the span element itself', () => {
    const { a } = buildParagraph()
    const range = document.createRange()
    range.setStart(a, 0)
    range.setEnd(a.firstChild as Text, 5)

    expect(isSelectionConfinedTo(range, a)).toBe(true)
    expect(resolveWordTap(selectionFor(range), a)).toBe('graph')
  })

  it('resolves the word itself for a collapsed selection (an ordinary click)', () => {
    // A real single click collapses the selection, so requiring a live range
    // made tap-to-translate unreachable except via double-click.
    const { a } = buildParagraph()
    const range = document.createRange()
    range.setStart(a.firstChild as Text, 2)
    range.collapse(true)

    expect(resolveWordTap(selectionFor(range), a)).toBe('graph')
  })

  it('returns null for a whitespace-only selection', () => {
    const { p, a } = buildParagraph()
    const whitespace = p.childNodes[1] as Text
    const range = document.createRange()
    range.setStart(whitespace, 0)
    range.setEnd(whitespace, whitespace.length)

    const selection = selectionFor(range)
    expect(selection.toString().trim()).toBe('')
    expect(resolveWordTap(selection, a)).toBeNull()
  })

  it('resolves the word itself when there is no selection object at all', () => {
    const { a } = buildParagraph()
    expect(resolveWordTap(null, a)).toBe('graph')
  })

  it('still returns null for a collapsed selection on an element with no text', () => {
    const { p } = buildParagraph()
    const empty = document.createElement('span')
    p.appendChild(empty)
    const range = document.createRange()
    range.setStart(p.firstChild as Text, 0)
    range.collapse(true)

    expect(resolveWordTap(selectionFor(range), empty)).toBeNull()
  })

  it('is symmetric: the same range is confined to a child, not to an ancestor', () => {
    const { p, a, b } = buildParagraph()
    const range = document.createRange()
    range.setStart(a.firstChild as Text, 0)
    range.setEnd(b.firstChild as Text, 4)

    // Spanning two words is contained by the paragraph but by neither word.
    expect(isSelectionConfinedTo(range, p)).toBe(true)
    expect(isSelectionConfinedTo(range, a)).toBe(false)
    expect(isSelectionConfinedTo(range, b)).toBe(false)
  })
})

/**
 * D11, second half: confinement alone cannot tell a tap from a deliberate
 * one-word selection, because both leave a selection inside a single span.
 * Pointer travel is the signal that separates them, and it is what makes
 * selecting one word with the mouse reach the selection actions at all.
 */
describe('reader-selection: tap vs. drag gesture (D11)', () => {
  it('counts a press and release at the same point as a tap', () => {
    expect(isTapGesture({ x: 100, y: 200 }, { x: 100, y: 200 })).toBe(true)
  })

  it('counts a tiny jitter as a tap', () => {
    expect(isTapGesture({ x: 100, y: 200 }, { x: 102, y: 203 })).toBe(true)
  })

  it('counts movement at the tolerance as a tap', () => {
    // Exactly TAP_MOVE_TOLERANCE_PX away, measured diagonally.
    expect(isTapGesture({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(true)
  })

  it('counts a one-word drag as a drag, not a tap', () => {
    expect(isTapGesture({ x: 100, y: 200 }, { x: 140, y: 200 })).toBe(false)
  })

  it('measures diagonally', () => {
    expect(isTapGesture({ x: 0, y: 0 }, { x: 30, y: 40 })).toBe(false)
  })

  it('falls back to a tap when no press point was recorded', () => {
    // Touch-synthesised and programmatic events have no paired mousedown; the
    // previous behaviour must be preserved rather than silently ignored.
    expect(isTapGesture(null, { x: 500, y: 500 })).toBe(true)
  })

  it('honours a custom tolerance', () => {
    expect(isTapGesture({ x: 0, y: 0 }, { x: 20, y: 0 }, 25)).toBe(true)
    expect(isTapGesture({ x: 0, y: 0 }, { x: 20, y: 0 }, 5)).toBe(false)
  })
})
