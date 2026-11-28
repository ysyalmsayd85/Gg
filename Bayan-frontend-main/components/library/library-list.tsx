"use client"

import Image from "next/image"
import { motion } from "framer-motion"
import { Star, Check, FileText, Clock, BookOpen } from "lucide-react"
import { useLanguage } from '@/lib/hooks/use-language'
import { BookOptionsMenu } from "./book-options-menu"
import type { LibraryBook } from "./types"

interface LibraryListProps {
  books: LibraryBook[]
  onOpenBook?: (book: LibraryBook) => void
  onAddToCollection?: (book: LibraryBook) => void
  onRemove?: (book: LibraryBook) => void
  onRemoveDownload?: (book: LibraryBook) => void
  onRead?: (book: LibraryBook) => void
}

export function LibraryList({ books, onOpenBook, onAddToCollection, onRemove, onRemoveDownload, onRead }: LibraryListProps) {
  const { t } = useLanguage()
  const hasMenu = !!(onOpenBook || onAddToCollection || onRemove || onRemoveDownload)
  return (
    <ul className="flex flex-col gap-3">
      {books.map((book, index) => (
        <motion.li
          key={book.id}
          layout
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ delay: index * 0.03, type: "spring", stiffness: 320, damping: 28 }}
        >
          <div
            role="button"
            tabIndex={0}
            onClick={() => onOpenBook?.(book)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                onOpenBook?.(book)
              }
            }}
            className="glass-surface group flex w-full items-center gap-4 rounded-2xl p-3 text-right shadow-sm transition-colors hover:border-primary/40"
          >
            <div className="relative aspect-2/3 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-muted shadow">
              <Image
                src={book.cover || "/placeholder.svg"}
                alt={t('book.cover_alt', { title: book.title })}
                fill
                sizes="64px"
                className="object-cover"
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="line-clamp-1 text-sm font-bold text-card-foreground glass-text-strong">{book.title}</h3>
                {book.downloaded ? (
                  <span
                    className="flex items-center gap-1 rounded-full bg-secondary/15 px-2 py-0.5 text-[0.65rem] font-semibold text-secondary"
                    aria-label={t('book.offline_available')}
                  >
                    <Check className="size-3" />
                    {t('book.downloaded_label')}
                  </span>
                ) : null}
              </div>
              <p className="line-clamp-1 text-xs text-muted-foreground">{book.author}</p>

              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.7rem] text-muted-foreground">
                {book.category ? (
                  <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-foreground">
                    {book.category}
                  </span>
                ) : null}
                {typeof book.rating === "number" ? (
                  <span className="flex items-center gap-1">
                    <Star className="size-3 fill-current text-secondary" />
                    {book.rating.toFixed(1)}
                  </span>
                ) : null}
                {typeof book.pages === "number" ? (
                  <span className="flex items-center gap-1">
                    <FileText className="size-3" />
                    {book.pages} {t('book.pages')}
                  </span>
                ) : null}
                {book.addedAt ? (
                  <span className="flex items-center gap-1">
                    <Clock className="size-3" />
                    {book.addedAt}
                  </span>
                ) : null}
              </div>

              {typeof book.progress === "number" && book.progress > 0 ? (
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-secondary"
                      style={{ width: `${Math.min(100, book.progress)}%` }}
                    />
                  </div>
                  <span className="text-[0.65rem] font-medium text-muted-foreground">
                    {book.progress}%
                  </span>
                  {onRead ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onRead(book)
                      }}
                      className="flex items-center gap-1 rounded-full bg-secondary/15 px-2.5 py-1 text-[0.7rem] font-semibold text-secondary transition-colors hover:bg-secondary/25"
                    >
                      <BookOpen className="size-3" />
                      {t('reader.continue_reading')}
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>

            {hasMenu ? (
              <BookOptionsMenu
                book={book}
                variant="button"
                onOpen={onOpenBook}
                onAddToCollection={onAddToCollection}
                onRemove={onRemove}
                onRemoveDownload={onRemoveDownload}
              />
            ) : null}
          </div>
        </motion.li>
      ))}
    </ul>
  )
}
