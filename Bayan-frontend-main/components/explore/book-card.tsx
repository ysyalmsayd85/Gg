'use client'

import { memo, useState } from 'react'
import { Bookmark, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'
import { isFeatureEnabled } from '@/lib/feature-flags'
import { AdaptiveImage } from '@/components/adaptive-image'
import type { Book } from '@/lib/types/explore'

type BookCardVariant = 'grid' | 'compact' | 'detail'

type BookCardProps = {
  book: Book
  onToggleSave?: (id: string) => void
  onOpen?: (id: string) => void
  className?: string
  variant?: BookCardVariant
}

export const BookCard = memo(function BookCard({ book, onToggleSave, onOpen, className, variant = 'grid' }: BookCardProps) {
  const { t } = useLanguage()
  const [loaded, setLoaded] = useState(false)

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={() => onOpen?.(book.id)}
        className={cn(
          'group shrink-0 snap-start text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-inset rounded-xl w-32 sm:w-36 transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-1.5 hover:shadow-[0_8px_28px_rgba(79,70,229,0.25)] active:scale-[0.97]',
          className,
        )}
        aria-label={t('book.open_book', { title: book.title })}
      >
        <div
          className="relative aspect-[2/3] w-full overflow-hidden rounded-xl shadow-lg"
          style={{ backgroundColor: book.categoryColor || '#1D4ED8' }}
        >
          <div className="absolute inset-y-0 right-0 w-2 bg-black/20" aria-hidden />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-white/10" aria-hidden />
          <span
            aria-hidden
            className="absolute inset-0 bg-gradient-to-b from-primary/15 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
          <div className="absolute inset-0 flex flex-col justify-between p-3">
            <span className="w-fit rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
              {book.category}
            </span>
            <h3 className="text-pretty text-sm font-bold leading-snug text-white drop-shadow">
              {book.title}
            </h3>
          </div>
        </div>
        <div className="mt-2 px-0.5">
          <h4 className="truncate text-sm font-semibold text-card-foreground">{book.title}</h4>
          <div className="mt-0.5 flex items-center justify-between gap-2">
            <p className="truncate text-xs text-muted-foreground">{book.author}</p>
            {book.rating > 0 && (
              <span className="flex shrink-0 items-center gap-0.5 text-xs font-medium text-status-pending-foreground">
                <Star size={12} className="fill-status-pending text-status-pending" />
                {book.rating.toFixed(1)}
              </span>
            )}
          </div>
        </div>
      </button>
    )
  }

  if (variant === 'detail') {
    return (
      <article
        className={cn(
          'group relative flex gap-4 overflow-hidden rounded-2xl bg-card p-3 shadow-sm ring-1 ring-border/60 transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:shadow-lg sm:p-4',
          className,
        )}
      >
        <div className="relative w-28 shrink-0 sm:w-32">
          <button
            type="button"
            onClick={() => onOpen?.(book.id)}
            className="relative block aspect-[3/4] w-full overflow-hidden rounded-xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            aria-label={t('book.open_book', { title: book.title })}
          >
            <div
              aria-hidden
              className={cn(
                'absolute inset-0 scale-110 bg-gradient-to-br from-muted to-accent transition-opacity duration-500',
                loaded ? 'opacity-0' : 'opacity-100',
              )}
            />
            <AdaptiveImage
              src={book.cover || '/placeholder.svg'}
              alt={t('book.cover_alt', { title: book.title })}
              fill
              sizes="128px"
              onLoad={() => setLoaded(true)}
              className={cn(
                'h-full w-full object-cover transition-all duration-500',
                loaded ? 'scale-100 blur-0' : 'scale-105 blur-xl',
              )}
            />
          </button>
          {onToggleSave && (
            <button
              type="button"
              onClick={() => onToggleSave(book.id)}
              aria-pressed={book.saved}
              aria-label={book.saved ? t('library.remove_book') : t('book.bookmark')}
              className="glass-strong absolute -top-1.5 -end-1.5 grid size-8 place-items-center rounded-full text-foreground transition-transform hover:scale-110 active:scale-95"
            >
              <Bookmark
                className={cn('size-3.5 transition-colors', book.saved && 'fill-secondary text-secondary')}
              />
            </button>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
          <span
            className="w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
            style={{ backgroundColor: book.categoryColor }}
          >
            {book.category}
          </span>
          <h3 className="line-clamp-2 font-heading text-base font-bold text-card-foreground">
            {book.title}
          </h3>
          <p className="line-clamp-1 text-sm text-muted-foreground">{book.author}</p>
          <div className="mt-auto flex items-center gap-3 pt-1">
            <span className="flex items-center gap-1 text-sm font-semibold text-foreground">
              <Star className="size-3.5 fill-amber-400 text-amber-400" />
              {book.rating.toFixed(1)}
            </span>
            {book.year > 0 && (
              <span className="text-xs text-muted-foreground">{book.year}</span>
            )}
          </div>
          {isFeatureEnabled('CONTENT_LICENSING') && book.license && (
            <span className="self-start rounded-full border border-border/50 px-2 py-0.5 text-[10px] text-muted-foreground">
              {book.license}
            </span>
          )}
        </div>
      </article>
    )
  }

  return (
    <article
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-border/60 transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-1.5 hover:shadow-[0_8px_32px_rgba(79,70,229,0.25)]',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onOpen?.(book.id)}
        className="relative block aspect-[3/4] w-full overflow-hidden bg-muted text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-inset rounded-2xl"
        aria-label={t('book.open_book', { title: book.title })}
      >
        <span
          aria-hidden
          className="absolute inset-x-0 top-0 z-10 h-0.5 bg-gradient-to-r from-transparent via-primary/60 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />
        <span
          aria-hidden
          className="absolute inset-0 z-10 bg-gradient-to-b from-primary/10 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />
        <div
          aria-hidden
          className={cn(
            'absolute inset-0 scale-110 bg-gradient-to-br from-muted to-accent transition-opacity duration-500',
            loaded ? 'opacity-0' : 'opacity-100',
          )}
        />
        <AdaptiveImage
          src={book.cover || '/placeholder.svg'}
          alt={t('book.cover_alt', { title: book.title })}
          fill
          sizes="(max-width: 640px) 50vw, 200px"
          onLoad={() => setLoaded(true)}
          className={cn(
            'h-full w-full object-cover transition-all duration-700 will-change-transform group-hover:scale-105',
            loaded ? 'scale-100 blur-0' : 'scale-105 blur-xl',
          )}
        />
        <span
          className="absolute top-3 start-3 rounded-full px-2.5 py-1 text-xs font-semibold text-white shadow-sm backdrop-blur-sm"
          style={{ backgroundColor: book.categoryColor }}
        >
          {book.category}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onToggleSave?.(book.id)}
        aria-pressed={book.saved}
        aria-label={book.saved ? t('library.remove_book') : t('book.bookmark')}
        className="glass-strong absolute top-3 end-3 grid size-9 place-items-center rounded-full text-foreground transition-transform hover:scale-110 active:scale-95"
      >
        <Bookmark
          className={cn('size-4.5 transition-colors', book.saved && 'fill-secondary text-secondary')}
        />
      </button>

      <div className="flex flex-1 flex-col gap-1 p-3.5">
        <h3 className="line-clamp-1 font-heading text-[0.95rem] font-bold text-card-foreground">
          {book.title}
        </h3>
        <p className="line-clamp-1 text-sm text-muted-foreground">{book.author}</p>
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="flex items-center gap-1 text-sm font-semibold text-foreground">
            <Star className="size-3.5 fill-amber-400 text-amber-400" />
            {book.rating.toFixed(1)}
          </span>
          {book.year > 0 && (
            <span className="text-xs text-muted-foreground">{book.year}</span>
          )}
        </div>
        {isFeatureEnabled('CONTENT_LICENSING') && book.license && (
          <span className="mt-1 self-start rounded-full border border-border/50 px-2 py-0.5 text-[10px] text-muted-foreground">
            {book.license}
          </span>
        )}
      </div>
    </article>
  )
}, (prev, next) => {
  return prev.book.id === next.book.id &&
         prev.book.saved === next.book.saved &&
         prev.variant === next.variant
})