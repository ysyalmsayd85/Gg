"use client"

import { useMemo } from "react"
import { ChevronLeft, Sparkles } from "lucide-react"
import { useLanguage } from "@/lib/hooks/use-language"
import { getCategoryColors } from "@/lib/data/category-colors"
import type { Book } from "@/lib/types/discover"
import { BookCard } from "./book-card"
import { HorizontalScroller } from "./horizontal-scroller"
import { Reveal } from "./reveal"

type PersonalizedRowProps = {
  basedOn: string
  books: Book[]
  onSeeAll?: () => void
  onOpen?: (id: string) => void
}

export function PersonalizedRow({ basedOn, books, onSeeAll, onOpen }: PersonalizedRowProps) {
  const { t } = useLanguage()

  const genreColor = useMemo(() => {
    const genreName = books[0]?.genre
    if (!genreName) return null
    return getCategoryColors(genreName)
  }, [books])

  return (
    <Reveal className="w-full">
      <div
        className="relative overflow-hidden rounded-3xl p-4 transition-colors duration-500 sm:p-6"
        style={{
          background: genreColor
            ? `linear-gradient(135deg, ${genreColor.gradientFrom}11, ${genreColor.gradientTo}08)`
            : undefined,
        }}
      >
        <div className="mb-3 flex items-end justify-between gap-3 px-1">
          <div className="min-w-0">
            <span className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">
              <Sparkles size={13} />
              {t('discover.recommended')}
            </span>
            <h2 className="text-pretty text-xl font-bold text-foreground">
              {t('discover.because_you_read') + ' «'}
              <span className="text-primary">{basedOn}</span>
              {"»..."}
            </h2>
          </div>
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
            <BookCard key={book.id} book={book} size="lg" onOpen={onOpen} />
          ))}
        </HorizontalScroller>
      </div>
    </Reveal>
  )
}
