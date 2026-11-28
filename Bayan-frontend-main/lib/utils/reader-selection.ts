/**
 * Selection disambiguation helpers for the reader.
 *
 * A single `mouseup` on a word span has to mean one of two very different
 * things, and the reader has to tell them apart:
 *
 *  1. **Word tap** — the user tapped (or double-tapped) one word. The intent is
 *     tap-to-translate / tap-for-pronunciation, and the selection the browser
 *     leaves behind is an artefact of the tap, not something the user built.
 *  2. **Text selection** — the user dragged across one or more lines. The
 *     intent is the five selection actions (Highlight / Note / Translate /
 *     Listen / Share) in {@link HighlightOverlay}.
 *
 * Comparing `selection.toString()` against the tapped segment is not enough:
 * a drag that happens to normalise (after trimming) to exactly one word would
 * be mistaken for a tap, the tap handler would stop propagation, and the
 * selection actions would never open. The structural question — *does the live
 * selection stay inside the tapped word?* — answers both cases correctly,
 * because a selection that spans two words or two lines can never have both of
 * its boundary points inside a single word element.
 */

/**
 * True when both ends of `range` live inside `element`.
 *
 * This is the structural test for "the user only touched this one word". It is
 * deliberately tolerant of `element` itself being a boundary container (a
 * selection anchored at offset 0 of the span), because `Node.contains()`
 * reports `true` for the node itself, which is the correct answer there.
 */
export function isSelectionConfinedTo(range: Range, element: Element): boolean {
  if (!element.contains(range.startContainer)) return false
  if (!element.contains(range.endContainer)) return false

  // Guard the element-as-container case: offsets on `element` are child
  // indices, so an out-of-range offset would mean a stale range object.
  if (range.startContainer === element && range.startOffset > element.childNodes.length) {
    return false
  }
  if (range.endContainer === element && range.endOffset > element.childNodes.length) {
    return false
  }

  return true
}

/**
 * Resolve a "word tap" on `element` to the tapped word's text, or `null` when
 * the gesture was a real (possibly multi-line) user selection.
 *
 * A single click in a real browser *collapses* the selection — Chromium leaves
 * `isCollapsed === true` and an empty string — so demanding a live selection
 * here meant tap-to-translate and tap-for-pronunciation never fired for an
 * ordinary tap, and only worked for a double-click (which does leave a
 * selection behind). With no selection the word under the pointer *is* the
 * target, and the element that received the event is that word, so its own
 * text is the answer.
 *
 * When a selection does exist (double-click, or a tap that extends an existing
 * one) it must still be confined to this word — otherwise the user was
 * selecting text and the selection actions must win.
 *
 * Returns the tapped text so the caller does not have to re-derive it.
 */
export function resolveWordTap(
  selection: Selection | null,
  element: Element,
): string | null {
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
    return (element.textContent ?? '').trim() || null
  }

  const text = selection.toString().trim()
  if (!text) return null

  if (!isSelectionConfinedTo(selection.getRangeAt(0), element)) return null

  return text
}

/**
 * How far the pointer may travel between press and release and still count as
 * a tap. Browsers start a text selection after only a pixel or two of
 * movement, and a deliberate one-word selection is exactly the case the reader
 * must not steal, so the tolerance is small.
 */
export const TAP_MOVE_TOLERANCE_PX = 5

export interface PointerPoint {
  x: number
  y: number
}

/**
 * True when the press→release pair looks like a tap rather than a drag.
 *
 * This is the signal that separates the two intents a single `mouseup` on one
 * word can carry. Confinement alone cannot: a user who drags across a single
 * word produces a selection confined to that word, which is indistinguishable
 * from a tap by shape alone. Movement is what separates them, and it is what
 * makes selecting one word with the mouse possible at all — under a pure
 * string/confinement test the tap handler would always win and the selection
 * actions would never open for a one-word selection.
 *
 * A missing press point (touch synthesised events, programmatic dispatch)
 * falls back to "tap", preserving the previous behaviour.
 */
export function isTapGesture(
  down: PointerPoint | null,
  up: PointerPoint,
  tolerance: number = TAP_MOVE_TOLERANCE_PX,
): boolean {
  if (!down) return true
  return Math.hypot(up.x - down.x, up.y - down.y) <= tolerance
}
