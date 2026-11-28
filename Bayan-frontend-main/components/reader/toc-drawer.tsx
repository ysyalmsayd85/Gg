"use client"

import { ListOrdered } from "lucide-react"
import { useLanguage } from "@/lib/hooks/use-language"
import type { Chapter } from "@/lib/types/reader"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { EmptyState } from "@/components/ui/empty-state"

interface TocDrawerProps {
  open: boolean
  chapters: Chapter[]
  /** start_index of the chapter the reader is currently in. */
  activeStartIndex?: number
  /** Backend page number per paragraph; used to show each chapter's page. */
  pages?: number[]
  onClose?: () => void
  onSelect?: (chapter: Chapter) => void
}

/**
 * T2.3: table of contents built from the chapters already parsed by
 * use-reader. Selecting a chapter jumps to its `start_index` paragraph.
 */
export function TocDrawer({
  open,
  chapters,
  activeStartIndex,
  pages,
  onClose,
  onSelect,
}: TocDrawerProps) {
  const { t, direction } = useLanguage()

  const pageFor = (chapter: Chapter): number | null => {
    if (!pages || pages.length === 0) return null
    const idx = Math.min(Math.max(chapter.start_index, 0), pages.length - 1)
    return pages[idx] ?? null
  }

  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose?.()}>
      <SheetContent side={direction === 'rtl' ? 'right' : 'left'} dir={direction} className="w-[86%] max-w-sm p-0">
        <SheetHeader className="border-b border-border px-4 py-4">
          <div className="flex items-center gap-2">
            <ListOrdered className="size-5 text-primary" />
            <SheetTitle className="text-base font-bold text-card-foreground">
              {t('reader.toc')}
            </SheetTitle>
            <span data-testid="toc-count" className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {chapters.length}
            </span>
          </div>
        </SheetHeader>

        <div className="reader-scroll flex-1 overflow-y-auto p-3">
          {chapters.length === 0 ? (
            <EmptyState icon={<ListOrdered className="size-8" />} description={t('reader.empty_toc')} />
          ) : (
            <ul className="flex flex-col gap-2">
              {chapters.map((chapter, i) => {
                const isActive = chapter.start_index === activeStartIndex
                const page = pageFor(chapter)
                return (
                  <li key={`${chapter.start_index}-${i}`}>
                    <button
                      type="button"
                      onClick={() => onSelect?.(chapter)}
                      aria-current={isActive ? 'true' : undefined}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-right transition-colors ${
                        isActive
                          ? "border-primary bg-primary/5"
                          : "border-border hover:bg-muted"
                      }`}
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-card-foreground">
                        {chapter.title}
                      </span>
                      {page != null && (
                        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                          {t('reader.page')} {page}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
