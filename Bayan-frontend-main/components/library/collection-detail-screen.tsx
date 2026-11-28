"use client"

import { motion } from "framer-motion"
import { ArrowRight, Pencil, Trash2, BookOpen } from "lucide-react"
import { LibraryGrid } from "./library-grid"
import { EmptyState } from "@/components/ui/empty-state"
import { useLanguage } from '@/lib/hooks/use-language'
import type { Collection, LibraryBook } from "./types"

interface CollectionDetailScreenProps {
  collection: Collection
  onBack: () => void
  onEdit: (collection: Collection) => void
  onDelete: (collection: Collection) => void
  onOpenBook?: (book: LibraryBook) => void
}

export function CollectionDetailScreen({
  collection,
  onBack,
  onEdit,
  onDelete,
  onOpenBook,
}: CollectionDetailScreenProps) {
  const { t } = useLanguage()
  const books = collection.books ?? []

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      {/* Sub-screen header */}
      <header className="glass-surface sticky top-0 z-10 flex items-center gap-3 px-4 py-3 shadow-sm">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('common.back')}
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted"
        >
          <ArrowRight className="size-5" />
        </button>

        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="line-clamp-1 text-base font-bold text-foreground glass-text-strong">{collection.name}</h1>
          <span className="text-xs text-muted-foreground glass-text">{t('library.books_count', { count: collection.bookCount })}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(collection)}
            aria-label={t('library.edit_collection')}
            className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
          >
            <Pencil className="size-4.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(collection)}
            aria-label={t('library.delete_collection')}
            className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-4.5" />
          </button>
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        {collection.description ? (
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-surface mb-6 rounded-2xl px-4 py-3 text-sm leading-relaxed text-card-foreground text-pretty"
          >
            {collection.description}
          </motion.p>
        ) : null}

        {books.length > 0 ? (
          <LibraryGrid books={books} onOpenBook={onOpenBook} />
        ) : (
          <EmptyState
            title={t('library.collection_empty')}
            description={t('library.collection_empty_desc')}
            icon={<BookOpen className="size-7" />}
          />
        )}
      </div>
    </div>
  )
}
