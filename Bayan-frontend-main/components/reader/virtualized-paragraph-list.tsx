"use client"

import type { ReactNode, RefObject } from "react"
import { Virtuoso, type VirtuosoHandle } from "react-virtuoso"

interface VirtualizedParagraphListProps {
  count: number
  /** Renders one paragraph; must include the `data-paragraph-index` anchor. */
  itemContent: (index: number) => ReactNode
  /** Fired when the first visible paragraph index changes while scrolling. */
  onVisibleStartChange?: (startIndex: number) => void
  initialTopMostItemIndex?: number
  /** The reader's own scroll container (customScrollParent keeps the existing scroller). */
  scrollParentRef: RefObject<HTMLDivElement | null>
  virtuosoRef: RefObject<VirtuosoHandle | null>
}

/**
 * T2.4: windowed rendering for large books. Only paragraphs near the
 * viewport are mounted, keeping scrolling and memory flat for multi-
 * thousand-paragraph books. The reader's existing scroll container stays in
 * place (customScrollParent), so selection tooltips, highlight overlays and
 * brightness dimming keep working unchanged.
 */
export function VirtualizedParagraphList({
  count,
  itemContent,
  onVisibleStartChange,
  initialTopMostItemIndex = 0,
  scrollParentRef,
  virtuosoRef,
}: VirtualizedParagraphListProps) {
  const scrollParent = scrollParentRef.current
  if (!scrollParent) return null

  return (
    <Virtuoso
      ref={virtuosoRef}
      customScrollParent={scrollParent}
      totalCount={count}
      itemContent={itemContent}
      rangeChanged={(range) => onVisibleStartChange?.(range.startIndex)}
      initialTopMostItemIndex={initialTopMostItemIndex}
      increaseViewportBy={{ top: 800, bottom: 1200 }}
    />
  )
}
