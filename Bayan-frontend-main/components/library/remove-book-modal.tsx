"use client"

import { AnimatePresence, motion } from "framer-motion"
import { Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useLanguage } from '@/lib/hooks/use-language'
import type { LibraryBook } from "./types"

interface RemoveBookModalProps {
  book: LibraryBook | null
  onConfirm: (book: LibraryBook) => void
  onCancel: () => void
}

export function RemoveBookModal({ book, onConfirm, onCancel }: RemoveBookModalProps) {
  const { t } = useLanguage()
  return (
    <AnimatePresence>
      {book ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-book-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
            className="absolute inset-0 bg-foreground/40 backdrop-blur-sm"
          />

          {/* Panel */}
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 340, damping: 30 }}
            className="glass-surface relative z-10 w-full max-w-md rounded-3xl p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <Trash2 className="size-5" />
              </div>
              <h2 id="remove-book-title" className="text-lg font-bold text-foreground glass-text-strong">
                {t('library.remove_book_confirm_title')}
              </h2>
            </div>

            <p className="text-sm leading-relaxed text-muted-foreground glass-text">
              {t('library.remove_book_confirm_desc', { title: book.title })}
            </p>

            <div className="mt-6 flex items-center justify-end gap-2">
              <Button type="button" variant="ghost" onClick={onCancel} className="rounded-full">
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => onConfirm(book)}
                // Opaque for the same reason as RemoveDownloadsModal: the translucent tonal variant drops below 4.5:1 on this dialog's blurred backdrop.
                className="rounded-full bg-destructive! text-white! dark:text-black!"
              >
                {t('library.remove_book')}
              </Button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  )
}
