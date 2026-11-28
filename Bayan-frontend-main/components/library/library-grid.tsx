"use client"

import { motion } from "framer-motion"
import { BookCard } from "./book-card"
import type { LibraryBook } from "./types"

interface LibraryGridProps {
  books: LibraryBook[]
  onOpenBook?: (book: LibraryBook) => void
  onAddToCollection?: (book: LibraryBook) => void
  onRemove?: (book: LibraryBook) => void
  onRemoveDownload?: (book: LibraryBook) => void
  onRead?: (book: LibraryBook) => void
}

export function LibraryGrid({ books, onOpenBook, onAddToCollection, onRemove, onRemoveDownload, onRead }: LibraryGridProps) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {books.map((book, index) => (
        <motion.li
          key={book.id}
          layout
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ delay: index * 0.03, type: "spring", stiffness: 320, damping: 28 }}
        >
          <BookCard book={book} onOpen={onOpenBook} onAddToCollection={onAddToCollection} onRemove={onRemove} onRemoveDownload={onRemoveDownload} onRead={onRead} />
        </motion.li>
      ))}
    </ul>
  )
}
