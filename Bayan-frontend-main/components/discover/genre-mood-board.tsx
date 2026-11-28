"use client"

import { useRef } from "react"
import { ArrowLeft } from "lucide-react"
import { useLanguage } from "@/lib/hooks/use-language"
import { getCategoryColors } from "@/lib/data/category-colors"
import type { Genre } from "@/lib/types/discover"
import { Reveal } from "./reveal"

type GenreMoodBoardProps = {
  title?: string
  genres: Genre[]
  onSelect?: (genre: Genre) => void
}

// T3.3/3.3.1: replaced framer-motion scroll parallax + whileInView stagger with
// CSS transitions and a once-only entrance animation. No continuous
// scroll-linked transforms.
export function GenreMoodBoard({ title, genres, onSelect }: GenreMoodBoardProps) {
  const { t } = useLanguage()
  const sectionRef = useRef<HTMLDivElement>(null)

  return (
    <Reveal className="w-full" ref={sectionRef}>
      <h2 className="mb-3 px-1 text-xl font-bold text-foreground text-balance">{title ?? t('discover.categories')}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {genres.map((genre, i) => {
          const colors = getCategoryColors(genre.name)
          const gradientFrom = colors.gradientFrom || genre.from
          const gradientTo = colors.gradientTo || genre.to
          return (
            <button
              key={genre.id}
              type="button"
              onClick={() => onSelect?.(genre)}
              style={{
                animationDelay: `${i * 60}ms`,
                backgroundImage: `linear-gradient(140deg, ${gradientFrom}, ${gradientTo})`,
              }}
              className="group relative aspect-[4/3] overflow-hidden rounded-2xl p-4 text-right shadow-md transition-[transform,box-shadow] duration-200 hover:scale-[1.03] active:scale-[0.97] animate-[mood-board-in_0.45s_cubic-bezier(0.22,1,0.36,1)_both] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              <div className="absolute inset-0 bg-black/10 transition-colors group-hover:bg-black/0" aria-hidden />
              <div
                className="absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-30"
                style={{
                  background: `radial-gradient(circle at 50% 50%, ${gradientFrom}55, transparent 70%)`,
                }}
                aria-hidden
              />
              <div className="relative flex h-full flex-col justify-between">
                <div>
                  <h3 className="text-base font-bold text-white drop-shadow">{genre.name}</h3>
                  <p className="mt-1 text-xs text-white/80">{genre.description}</p>
                </div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                    {genre.count} {t('explore.type_book')}
                  </span>
                  <ArrowLeft
                    size={16}
                    className="text-white transition-transform group-hover:-translate-x-1"
                  />
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </Reveal>
  )
}
