"use client"

import { Bookmark as BookmarkIcon, Clock, X } from "lucide-react"
import { useLanguage } from "@/lib/hooks/use-language"
import type { Bookmark } from "@/lib/types/reader"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { EmptyState } from "@/components/ui/empty-state"

interface BookmarkListProps {
  open: boolean
  bookmarks: Bookmark[]
  currentPage: number
  onClose?: () => void
  onSelect?: (bookmark: Bookmark) => void
  onRemove?: (id: string) => void
}

export function BookmarkList({
  open,
  bookmarks,
  currentPage,
  onClose,
  onSelect,
  onRemove,
}: BookmarkListProps) {
  const { t, direction } = useLanguage()
  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose?.()}>
      <SheetContent side={direction === 'rtl' ? 'right' : 'left'} dir={direction} className="w-[86%] max-w-sm p-0">
        <SheetHeader className="border-b border-border px-4 py-4">
          <div className="flex items-center gap-2">
            <BookmarkIcon className="size-5 text-primary" />
            <SheetTitle className="text-base font-bold text-card-foreground">
              {t('reader.bookmarks')}
            </SheetTitle>
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {bookmarks.length}
            </span>
          </div>
        </SheetHeader>

        <div className="reader-scroll flex-1 overflow-y-auto p-3">
          {bookmarks.length === 0 ? (
            <EmptyState icon={<BookmarkIcon className="size-8" />} description={t('reader.empty_bookmarks')} />
          ) : (
            <ul className="flex flex-col gap-2">
              {bookmarks.map((bm) => {
                const isCurrent = bm.page === currentPage
                return (
                  <li key={bm.id}>
                    <div
                      className={`group flex items-center gap-3 rounded-2xl border p-3 transition-colors ${
                        isCurrent
                          ? "border-primary bg-primary/5"
                          : "border-border hover:bg-muted"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelect?.(bm)}
                        className="flex flex-1 items-center gap-3 text-right"
                      >
                        <span className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <span className="text-sm font-bold leading-none">{bm.page}</span>
                          <span className="text-[9px] leading-none mt-0.5">{t('reader.page')}</span>
                        </span>
                        <span className="flex flex-col gap-1 overflow-hidden">
                          <span className="truncate text-sm font-semibold text-card-foreground">
                            {bm.label}
                          </span>
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="size-3" />
                            {bm.savedAt}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove?.(bm.id)}
                        aria-label={t('reader.remove_bookmark')}
                        className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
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
