'use client'

import { useRef } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Flame } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { spring } from '@/lib/motion'
import { BookCard } from './book-card'
import type { Book } from '@/lib/types/explore'

type TrendingCarouselProps = {
  title: string
  books: Book[]
  onToggleSave?: (id: string) => void
  onOpenBook?: (id: string) => void
}

export function TrendingCarousel({
  title,
  books,
  onToggleSave,
  onOpenBook,
}: TrendingCarouselProps) {
  const { t, direction } = useLanguage()
  const trackRef = useRef<HTMLDivElement>(null)
  const prefersReducedMotion = useReducedMotion()

  const scrollBy = (scrollDir: 'next' | 'prev') => {
    const el = trackRef.current
    if (!el) return
    const amount = el.clientWidth * 0.8
    const isRTL = direction === 'rtl'
    const forward = isRTL ? scrollDir === 'next' : scrollDir === 'prev'
    el.scrollBy({ left: forward ? -amount : amount, behavior: 'smooth' })
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-heading text-xl font-bold text-foreground">
          <span className="grid size-9 place-items-center rounded-xl bg-secondary/12 text-secondary">
            <Flame className="size-5" />
          </span>
          {title}
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollBy('prev')}
            aria-label={t('common.previous')}
            className="grid size-9 place-items-center rounded-full bg-card text-foreground ring-1 ring-border transition-colors hover:bg-accent"
          >
            <ChevronRight className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => scrollBy('next')}
            aria-label={t('common.next')}
            className="grid size-9 place-items-center rounded-full bg-card text-foreground ring-1 ring-border transition-colors hover:bg-accent"
          >
            <ChevronLeft className="size-5" />
          </button>
        </div>
      </div>

      <motion.div
        ref={trackRef}
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: '-60px' }}
        className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2"
      >
        {books.map((book) => (
          <motion.div
            key={book.id}
            variants={{
              hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 20 },
              show: {
                opacity: 1,
                y: 0,
                transition: prefersReducedMotion ? { duration: 0.001 } : spring,
              },
            }}
            className="w-40 shrink-0 snap-start sm:w-44"
          >
            <BookCard book={book} onToggleSave={onToggleSave} onOpen={onOpenBook} />
          </motion.div>
        ))}
      </motion.div>
    </section>
  )
}
