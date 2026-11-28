'use client'

import { useState } from 'react'
import Image from 'next/image'
import {
  ArrowRight,
  ChevronLeft,
  Download,
  BookmarkPlus,
  FolderPlus,
  Share2,
  Sparkles,
  HardDrive,
  FileText,
  ChevronDown,
  BookOpen,
  Loader2,
  Check,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { isFeatureEnabled } from '@/lib/feature-flags'
import { BookCard } from './book-card'
import { RatingDisplay } from './rating-display'
import type { Book, BookDetail } from '@/lib/types/explore'

type BookDetailScreenProps = {
  book: BookDetail
  similarBooks: Book[]
  saved?: boolean
  onBack?: () => void
  onDownload?: (id: string) => void
  onToggleSave?: (id: string) => void
  onShare?: (id: string) => void
  onRequestSimilar?: (id: string) => void
  onAddToCollection?: (id: string) => void
  onToggleSaveBook?: (id: string) => void
  onOpenBook?: (id: string) => void
  onRead?: (id: string) => void
  // FP-2.2: live download states surfaced on the primary actions.
  isDownloading?: boolean
  downloaded?: boolean
  downloadMessage?: string | null
  onCancelDownload?: () => void
}

function Badge({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof HardDrive
  label: string
  value: string
}) {
  return (
    <div className="glass flex items-center gap-2 rounded-2xl px-3.5 py-2">
      <Icon className="size-4 text-primary" />
      <div className="flex flex-col leading-tight">
        <span className="text-[0.65rem] text-muted-foreground glass-text">{label}</span>
        <span className="font-heading text-sm font-bold text-foreground glass-text-strong">{value}</span>
      </div>
    </div>
  )
}

function BookRow({
  title,
  books,
  onToggleSave,
  onOpen,
}: {
  title: string
  books: Book[]
  onToggleSave?: (id: string) => void
  onOpen?: (id: string) => void
}) {
  // T3.3: an empty carousel renders nothing at all — no orphaned heading.
  if (books.length === 0) return null

  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-heading text-lg font-bold text-foreground">{title}</h2>
      <div
        className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2"
      >
        {books.map((book, i) => (
          <div
            key={book.id}
            style={{ animationDelay: `${i * 60}ms` }}
            className="w-40 shrink-0 snap-start animate-[mood-board-in_0.45s_cubic-bezier(0.22,1,0.36,1)_both] sm:w-44"
          >
            <BookCard book={book} onToggleSave={onToggleSave} onOpen={onOpen} />
          </div>
        ))}
      </div>
    </section>
  )
}

export function BookDetailScreen({
  book,
  similarBooks,
  saved,
  onBack,
  onDownload,
  onToggleSave,
  onShare,
  onRequestSimilar,
  onAddToCollection,
  onToggleSaveBook,
  onOpenBook,
  onRead,
  isDownloading,
  downloaded,
  downloadMessage,
  onCancelDownload,
}: BookDetailScreenProps) {
  const { t, language } = useLanguage()
  const [expanded, setExpanded] = useState(false)

  return (
    <div
      className="relative h-screen overflow-y-auto overflow-x-hidden bg-background"
    >
      {/* Header */}
      <div className="relative h-80 w-full overflow-hidden sm:h-96">
        <div
          className="absolute inset-0 scale-125"
          aria-hidden="true"
        >
          <Image
            src={book.cover || '/placeholder.svg'}
            alt=""
            fill
            className="h-full w-full object-cover blur-2xl"
          />
        </div>
        <div
          className="absolute inset-0 bg-gradient-to-b from-primary/30 via-foreground/40 to-background"
          aria-hidden="true"
        />

        {/* Top bar */}
        <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between p-4">
          <button
            type="button"
            onClick={onBack}
            aria-label={t('common.back')}
            className="glass-strong grid size-10 place-items-center rounded-full text-foreground transition-transform hover:scale-105 active:scale-95"
          >
            <ArrowRight className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => onShare?.(book.id)}
            aria-label={t('common.share')}
            className="glass-strong grid size-10 place-items-center rounded-full text-foreground transition-transform hover:scale-105 active:scale-95"
          >
            <Share2 className="size-5" />
          </button>
        </div>

        {/* Floating cover */}
        <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center pb-4">
          <Image
            src={book.cover || '/placeholder.svg'}
            alt={t('book.cover_alt', { title: book.title })}
            width={160}
            height={208}
            className="h-52 w-40 rounded-2xl object-cover shadow-2xl ring-1 ring-border/40"
          />
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 animate-[section-enter_0.4s_ease-out_both] sm:px-6">
        {/* Breadcrumbs */}
        <nav aria-label={t('explore.breadcrumbs')} className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
          {book.breadcrumbs.map((crumb, i) => (
            <span key={crumb} className="flex items-center gap-1.5">
              <span className={cn(i === book.breadcrumbs.length - 1 && 'font-semibold text-primary')}>
                {crumb}
              </span>
              {i < book.breadcrumbs.length - 1 && <ChevronLeft className="size-3.5" />}
            </span>
          ))}
        </nav>

        {/* Title block */}
        <div className="flex flex-col items-center gap-2 text-center">
          <h1 className="font-heading text-2xl font-extrabold leading-tight text-foreground text-balance sm:text-3xl">
            {book.title}
          </h1>
          <p className="text-base text-muted-foreground">
            {book.publisher ? `${book.author} · ${book.publisher}` : book.author}
          </p>
          <p className="text-sm text-muted-foreground">{t('book.pub_year')} {book.year}</p>
          <RatingDisplay
            rating={book.rating}
            reviewsCount={book.reviewsCount}
            size="md"
            className="mt-1 justify-center"
          />
        </div>

        {/* Badges — T3.3: only render metadata the API actually provides */}
        {(book.fileSize || (book.pages && book.pages > 0)) && (
          <div className="flex flex-wrap items-center justify-center gap-3">
            {book.fileSize && <Badge icon={HardDrive} label={t('explore.file_size')} value={book.fileSize} />}
            {book.pages && book.pages > 0 && (
              <Badge
                icon={FileText}
                label={t('book.pages')}
                value={`${book.pages.toLocaleString(getIntlLocale(language))}`}
              />
            )}
          </div>
        )}

        {/* License & provenance badges */}
        {isFeatureEnabled('CONTENT_LICENSING') && (book.license || book.provenance) && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {book.license && (
              <span className="inline-flex items-center gap-1 rounded-full border border-border/60 px-3 py-1 text-xs font-medium text-muted-foreground">
                {book.license}
              </span>
            )}
            {book.provenance && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/8 px-3 py-1 text-xs font-medium text-primary">
                {book.provenance}
              </span>
            )}
          </div>
        )}

        {/* Primary actions */}
        <div className="flex flex-col gap-2.5">
          <Button
            size="lg"
            className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={() => onRead?.(book.id)}
          >
            <BookOpen className="size-4.5" />
            {t('common.read')}
          </Button>
          <div className="flex gap-2.5">
            <Button
              size="lg"
              variant={downloaded ? 'outline' : 'default'}
              className={cn('flex-[2] gap-2', downloaded ? 'border-secondary text-secondary' : 'bg-primary text-primary-foreground hover:bg-primary/90')}
              onClick={() => onDownload?.(book.id)}
              disabled={isDownloading}
            >
              {isDownloading ? (
                <Loader2 className="size-4.5 animate-spin" />
              ) : downloaded ? (
                <Check className="size-4.5" />
              ) : (
                <Download className="size-4.5" />
              )}
              {downloaded ? t('book.downloaded_label') : isDownloading ? t('book.downloading') : t('common.download')}
            </Button>
            {isDownloading && onCancelDownload ? (
              <Button
                variant="ghost"
                size="lg"
                className="flex-1 gap-2 text-muted-foreground hover:bg-accent"
                onClick={onCancelDownload}
              >
                {t('common.cancel')}
              </Button>
            ) : (
              <Button
                variant="outline"
                size="lg"
                className={cn('flex-1 gap-2', saved && 'border-secondary text-secondary')}
                onClick={() => onToggleSave?.(book.id)}
              >
                <BookmarkPlus className={cn('size-4.5', saved && 'fill-secondary')} />
                <span className="hidden sm:inline">{t('explore.save_to_library')}</span>
                <span className="sm:hidden">{t('common.save')}</span>
              </Button>
            )}
          </div>
          {downloadMessage ? (
            <p role="alert" className="text-center text-xs font-medium text-destructive">
              {t(downloadMessage)}
            </p>
          ) : null}
          <div className="flex gap-2.5">
            <Button
              variant="secondary"
              size="lg"
              className="flex-1 gap-2 bg-secondary/12 text-secondary hover:bg-secondary/20"
              onClick={() => onShare?.(book.id)}
            >
              <Share2 className="size-4.5" />
              {t('common.share')}
            </Button>
            <Button
              variant="ghost"
              size="lg"
              className="flex-1 gap-2 text-foreground hover:bg-accent"
              onClick={() => onRequestSimilar?.(book.id)}
            >
              <Sparkles className="size-4.5 text-secondary" />
              {t('explore.request_similar')}
            </Button>
          </div>
          {onAddToCollection && (
            <Button
              variant="outline"
              size="lg"
              className="w-full gap-2"
              onClick={() => onAddToCollection(book.id)}
            >
              <FolderPlus className="size-4.5" />
              {t('library.add_to_collection')}
            </Button>
          )}
        </div>

        {/* Expandable description */}
        <section className="flex flex-col gap-2">
          <h2 className="font-heading text-lg font-bold text-foreground">{t('explore.about_book')}</h2>
          <p
            className={cn(
              'text-[0.95rem] leading-loose text-foreground/80',
              !expanded && 'line-clamp-4',
            )}
          >
            {book.description}
          </p>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex w-fit items-center gap-1 text-sm font-semibold text-primary"
          >
            {expanded ? t('explore.show_less') : t('explore.read_more')}
            <ChevronDown className={cn('size-4 transition-transform', expanded && 'rotate-180')} />
          </button>
        </section>

        {/* Tags — horizontal scroll chips */}
        <section className="flex flex-col gap-3">
          <h2 className="font-heading text-lg font-bold text-foreground">{t('book.tags')}</h2>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {book.tags.map((tag) => (
              <button
                key={tag}
                type="button"
                className="shrink-0 whitespace-nowrap rounded-full bg-primary/8 px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/15"
              >
                #{tag}
              </button>
            ))}
          </div>
        </section>

        {/* Carousels */}
        <BookRow
          title={t('book.similar_books')}
          books={similarBooks}
          onToggleSave={onToggleSaveBook}
          onOpen={onOpenBook}
        />
      </div>
    </div>
  )
}
