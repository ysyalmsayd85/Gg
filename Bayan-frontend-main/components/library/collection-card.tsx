"use client"

import { AdaptiveImage } from "@/components/adaptive-image"
import { Library } from "lucide-react"
import { cn } from "@/lib/utils"
import { useLanguage } from '@/lib/hooks/use-language'
import { getCategoryColors } from '@/lib/data/category-colors'
import type { Collection } from "./types"

interface CollectionCardProps {
  collection: Collection
  onOpen?: (collection: Collection) => void
  colSpan?: string
}

export function CollectionCard({ collection, onOpen, colSpan }: CollectionCardProps) {
  const { t } = useLanguage()
  const covers = collection.covers.slice(0, 4)

  const accent = getCategoryColors(collection.name)
  const gradientFrom = accent.gradientFrom
  const gradientTo = accent.gradientTo

  return (
    <button
      type="button"
      onClick={() => onOpen?.(collection)}
      className={cn(
        "relative flex flex-col gap-3 overflow-hidden rounded-2xl p-3 text-right shadow-sm ring-1 ring-border/60 transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:scale-[1.03] hover:shadow-lg active:scale-[0.98]",
        colSpan || 'w-full',
      )}
      style={{
        background: `linear-gradient(145deg, color-mix(in oklch, ${gradientFrom} 12%, var(--card)), color-mix(in oklch, ${gradientTo} 6%, var(--card)))`,
      }}
      aria-label={t('book.open_collection', { name: collection.name })}
    >
      {/* Gradient accent bar */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-1"
        style={{
          background: `linear-gradient(90deg, ${gradientFrom}, ${gradientTo})`,
        }}
      />

      {/* Cover mosaic */}
      <div className={cn("relative w-full overflow-hidden rounded-xl", colSpan ? 'h-40 sm:h-52' : 'h-28')}
        style={{ backgroundColor: `color-mix(in oklch, ${gradientFrom} 15%, var(--muted))` }}
      >
        {covers.length > 0 ? (
          <CoverMosaic covers={covers} name={collection.name} t={t} featured={!!colSpan} />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <Library className={colSpan ? 'size-12' : 'size-8'} />
          </div>
        )}
      </div>

      <div className="relative flex flex-col gap-0.5">
        <h3 className={cn("line-clamp-1 font-bold text-card-foreground", colSpan ? 'text-base' : 'text-sm')}>{collection.name}</h3>
        <p className="text-xs text-muted-foreground">{t('library.books_count', { count: collection.bookCount })}</p>
      </div>
    </button>
  )
}

function CoverMosaic({ covers, name, t, featured }: { covers: string[]; name: string; t: (k: string, p?: Record<string, string | number>) => string; featured?: boolean }) {
  if (covers.length >= 4) {
    return (
      <div className="grid size-full grid-cols-2 grid-rows-2 gap-0.5">
        {covers.map((cover, i) => (
          <div key={i} className="relative size-full">
            <AdaptiveImage
              src={cover || "/placeholder.svg"}
              alt={t('book.cover_collection_alt', { name })}
              fill
              sizes="150px"
              className="object-cover"
            />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="relative flex size-full items-center justify-center">
      {covers.map((cover, i) => {
        const offset = (i - (covers.length - 1) / 2) * (featured ? 50 : 26)
        const rotate = (i - (covers.length - 1) / 2) * 8
        return (
          <div
            key={i}
            className="absolute overflow-hidden rounded-lg border-2 border-card bg-muted shadow-md"
            style={{
              width: featured ? '7rem' : '4rem',
              height: featured ? '10rem' : '6rem',
              transform: `translateX(${offset}px) rotate(${rotate}deg)`,
              zIndex: i,
            }}
          >
            <AdaptiveImage
              src={cover || "/placeholder.svg"}
              alt={t('book.cover_collection_alt', { name })}
              fill
              sizes="100px"
              className="object-cover"
            />
          </div>
        )
      })}
    </div>
  )
}