"use client"

import { memo } from "react"
import { Star, Check, BookOpen } from "lucide-react"
import { cn } from "@/lib/utils"
import { AdaptiveImage } from "@/components/adaptive-image"
import { useLanguage } from '@/lib/hooks/use-language'
import { BookOptionsMenu } from "./book-options-menu"
import type { LibraryBook } from "./types"

interface BookCardProps {
  book: LibraryBook
  onOpen?: (book: LibraryBook) => void
  onAddToCollection?: (book: LibraryBook) => void
  onRemove?: (book: LibraryBook) => void
  onRemoveDownload?: (book: LibraryBook) => void
  onRead?: (book: LibraryBook) => void
}

export const BookCard = memo(function BookCard({ book, onOpen, onAddToCollection, onRemove, onRemoveDownload, onRead }: BookCardProps) {
  const { t } = useLanguage()
  const hasMenu = !!(onOpen || onAddToCollection || onRemove || (onRemoveDownload && book.downloaded))
  // WCAG 4.1.2: the card's "open" action and its overlay controls (options menu,
  // continue-reading) are siblings, not nested. Wrapping them in the card's own
  // <button> made every overlay control a focusable descendant of a button,
  // which axe reports as a serious `nested-interactive` violation. The wrapper
  // keeps `group` so the hover/press styling is unchanged.
  return (
    <div className="group relative flex w-full flex-col gap-2 text-right transition-[transform] duration-200 ease-out hover:-translate-y-1 active:scale-[0.98]">
      <div className="relative aspect-2/3 w-full overflow-hidden rounded-xl border border-border bg-muted shadow-md">
        <button
          type="button"
          onClick={() => onOpen?.(book)}
          className="absolute inset-0 h-full w-full cursor-pointer"
          aria-label={t('book.open_book', { title: book.title })}
        >
          <AdaptiveImage
            src={book.cover || "/placeholder.svg"}
            alt={t('book.cover_alt', { title: book.title })}
            fill
            sizes="(max-width: 640px) 50vw, 200px"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />

          {book.downloaded ? (
            <span
              className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-secondary text-secondary-foreground shadow"
              aria-label={t('book.offline_available')}
            >
              <Check className="size-3.5" />
            </span>
          ) : null}

          {typeof book.progress === "number" && book.progress > 0 ? (
            <div className="absolute inset-x-0 bottom-0 h-1.5 bg-foreground/15">
              <div
                className="h-full bg-secondary"
                style={{ width: `${Math.min(100, book.progress)}%` }}
              />
            </div>
          ) : null}
        </button>

        {hasMenu ? (
          <BookOptionsMenu
            book={book}
            variant="overlay"
            onOpen={onOpen}
            onAddToCollection={onAddToCollection}
            onRemove={onRemove}
            onRemoveDownload={onRemoveDownload}
          />
        ) : null}

        {onRead && typeof book.progress === "number" && book.progress > 0 ? (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation()
              onRead(book)
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                e.stopPropagation()
                onRead(book)
              }
            }}
            className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1.5 rounded-lg bg-secondary/95 py-1.5 text-[0.7rem] font-semibold text-secondary-foreground shadow transition-transform group-hover:scale-[1.02]"
            aria-label={t('reader.continue_reading')}
          >
            <BookOpen className="size-3.5" />
            {t('reader.continue_reading')}
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-0.5">
        <h3 className="line-clamp-2 text-sm font-bold leading-tight text-card-foreground">
          {book.title}
        </h3>
        <p className="line-clamp-1 text-xs text-muted-foreground">{book.author}</p>
        {book.downloaded && (book.size || book.format) ? (
          <p className="line-clamp-1 text-xs text-muted-foreground" aria-label={t('book.downloaded_label')}>
            {[book.size, book.format].filter(Boolean).join(" · ")}
          </p>
        ) : null}
        {typeof book.rating === "number" ? (
          <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-foreground">
            <Star className={cn("size-3.5 fill-current text-secondary")} />
            {book.rating.toFixed(1)}
          </span>
        ) : null}
      </div>
    </div>
  )
})