"use client"

import { ChevronLeft } from "lucide-react"
import { motion } from "framer-motion"
import { useLanguage } from "@/lib/hooks/use-language"
import type { Book } from "@/lib/types/discover"
import { BookCard } from "./book-card"
import { HorizontalScroller } from "./horizontal-scroller"
import { Reveal } from "./reveal"

type ContentRowProps = {
  title: string
  books: Book[]
  onSeeAll?: () => void
  onOpen?: (id: string) => void
  layout?: "row" | "bento"
}

export function ContentRow({ title, books, onSeeAll, onOpen, layout = "row" }: ContentRowProps) {
  const { t } = useLanguage()

  if (layout === "bento" && books.length > 0) {
    const [first, ...rest] = books
    return (
      <Reveal className="w-full">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <h2 className="text-xl font-bold text-foreground text-balance">{title}</h2>
          <button
            type="button"
            onClick={onSeeAll}
            className="inline-flex shrink-0 items-center gap-0.5 text-sm font-semibold text-primary transition-colors hover:text-primary/80"
          >
            {t('common.see_all')}
            <ChevronLeft size={16} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {first && (
            <div className="col-span-2 row-span-2 hidden sm:block">
              <BookCard book={first} size="lg" onOpen={onOpen} />
            </div>
          )}
          {rest.slice(0, 6).map((book) => (
            <motion.div
              key={book.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 26 }}
            >
              <BookCard book={book} size="md" onOpen={onOpen} />
            </motion.div>
          ))}
          <div className="block sm:hidden">
            <BookCard book={first} size="md" onOpen={onOpen} />
          </div>
        </div>
      </Reveal>
    )
  }

  return (
    <Reveal className="w-full">
      <div className="mb-3 flex items-center justify-between gap-3 px-1">
        <h2 className="text-xl font-bold text-foreground text-balance">{title}</h2>
        <button
          type="button"
          onClick={onSeeAll}
          className="inline-flex shrink-0 items-center gap-0.5 text-sm font-semibold text-primary transition-colors hover:text-primary/80"
        >
          {t('common.see_all')}
          <ChevronLeft size={16} />
        </button>
      </div>
      <HorizontalScroller>
        {books.map((book) => (
          <BookCard key={book.id} book={book} onOpen={onOpen} />
        ))}
      </HorizontalScroller>
    </Reveal>
  )
}
