/**
 * T2.3/T2.4 reader pagination helpers.
 *
 * Page tracking is scroll-based, so the visible position is expressed as a
 * paragraph index (not a `(page-1) * N` guess). When the backend supplies
 * per-paragraph page boundaries these helpers map between paragraphs and
 * pages; callers fall back to ratio heuristics when no boundaries exist.
 */

/**
 * T2.4: books larger than this are windowed through react-virtuoso;
 * smaller ones render inline exactly as before.
 */
export const VIRTUALIZATION_THRESHOLD = 500

export function shouldVirtualizeParagraphs(paragraphCount: number): boolean {
  return paragraphCount > VIRTUALIZATION_THRESHOLD
}

/** Index of the paragraph at (or just above) the current scroll offset. */
export function computeVisibleParagraph(
  scrollTop: number,
  scrollHeight: number,
  clientHeight: number,
  paragraphCount: number,
): number {
  if (paragraphCount <= 0) return 0
  const range = scrollHeight - clientHeight
  if (range <= 0) return 0
  const fraction = Math.min(1, Math.max(0, scrollTop / range))
  return Math.min(paragraphCount - 1, Math.floor(fraction * paragraphCount))
}

/** First paragraph belonging to `page`, or -1 when the page is not covered. */
export function firstParagraphIndexForPage(pages: number[], page: number): number {
  for (let i = 0; i < pages.length; i++) {
    if (pages[i] >= page) return i
  }
  return -1
}
