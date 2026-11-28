"use client"

import { motion } from "framer-motion"
import { BookOpen } from "lucide-react"
import { useLanguage } from "@/lib/hooks/use-language"
import type { Author } from "@/lib/types/discover"
import { HorizontalScroller } from "./horizontal-scroller"
import { Reveal } from "./reveal"

type AuthorSpotlightProps = {
  title?: string
  authors: Author[]
  onSelect?: (author: Author) => void
}

export function AuthorSpotlight({ title, authors, onSelect }: AuthorSpotlightProps) {
  const { t } = useLanguage()
  return (
    <Reveal className="w-full">
      <h2 className="mb-3 px-1 text-xl font-bold text-foreground text-balance">{title ?? t('discover.author_spotlight')}</h2>
      <HorizontalScroller>
        {authors.map((author) => (
          <button
            key={author.id}
            type="button"
            onClick={() => onSelect?.(author)}
            className="flex w-36 shrink-0 snap-start flex-col items-center gap-3 rounded-2xl glass p-4 text-center"
          >
            <motion.span
              whileHover={{ scale: 1.06 }}
              transition={{ type: "spring", stiffness: 300, damping: 18 }}
              className="flex h-20 w-20 items-center justify-center rounded-full text-xl font-bold text-white shadow-lg ring-4 ring-white/50"
              style={{ backgroundColor: author.color }}
              aria-hidden
            >
              {author.initials}
            </motion.span>
            <div>
              <h3 className="text-sm font-bold text-card-foreground glass-text-strong">{author.name}</h3>
              {author.era && <p className="mt-0.5 text-[11px] text-muted-foreground glass-text">{author.era}</p>}
            </div>
            <span className="mt-auto inline-flex items-center gap-1 rounded-full bg-secondary/10 px-2.5 py-1 text-xs font-semibold text-secondary">
              <BookOpen size={13} />
              {author.bookCount} {t('explore.type_book')}
            </span>
          </button>
        ))}
      </HorizontalScroller>
    </Reveal>
  )
}
