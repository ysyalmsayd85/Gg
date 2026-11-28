"use client"

import { Moon } from "lucide-react"
import type { SeasonalContent } from "@/lib/types/discover"
import { BookCard } from "./book-card"
import { HorizontalScroller } from "./horizontal-scroller"

type SeasonalSectionProps = {
  content: SeasonalContent
  onOpen?: (id: string) => void
}

// T3.3/3.3.1: replaced framer-motion useScroll/useTransform parallax with a
// static decorative glow + CSS entrance. No continuous scroll-linked
// transforms on low-end devices.
export function SeasonalSection({ content, onOpen }: SeasonalSectionProps) {
  // When the API returns no seasonal payload the store falls back to
  // `emptySeasonal`, whose `from`/`to` are empty strings. That makes
  // `linear-gradient(150deg, , )` invalid CSS, so the browser drops the
  // background entirely and the `text-white` heading/eyebrow/body copy end up
  // on the light page background (axe measured 1.03:1). Render nothing rather
  // than an illegible panel.
  if (!content.from || !content.to) return null

  return (
    <section
      className="relative overflow-hidden rounded-3xl p-6 shadow-xl animate-[section-enter_0.6s_cubic-bezier(0.22,1,0.36,1)_both] sm:p-8"
      style={{ backgroundImage: `linear-gradient(150deg, ${content.from}, ${content.to})` }}
    >
      {/* Decorative glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full animate-[glow-drift_14s_ease-in-out_infinite_alternate]"
        style={{ background: 'radial-gradient(ellipse 200px 200px at 50% 50%, rgba(255,255,255,0.25) 0%, transparent 60%)' }}
      />
      <div className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
          <Moon size={13} />
          {content.eyebrow}
        </span>
        <h2 className="mt-3 text-2xl font-bold text-white text-balance">{content.title}</h2>
        <p className="mt-2 max-w-md text-pretty text-sm leading-relaxed text-white/85">
          {content.description}
        </p>

        <div className="mt-5">
          <HorizontalScroller>
            {content.books.map((book) => (
              <BookCard key={book.id} book={book} onOpen={onOpen} />
            ))}
          </HorizontalScroller>
        </div>
      </div>
    </section>
  )
}
