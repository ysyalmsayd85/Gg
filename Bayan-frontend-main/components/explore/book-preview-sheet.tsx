'use client'

import Image from 'next/image'
import { AnimatePresence, motion, type PanInfo } from 'framer-motion'
import { Download, Bookmark, FolderPlus, ArrowLeft, FileText, BarChart3, HardDrive, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { RatingDisplay } from './rating-display'
import type { BookDetail } from '@/lib/types/explore'

type BookPreviewSheetProps = {
  book: BookDetail | null
  open: boolean
  loading?: boolean
  onClose: () => void
  onDownload?: (id: string) => void
  onToggleSave?: (id: string) => void
  onAddToCollection?: (id: string) => void
  onOpenDetail?: (id: string) => void
  saved?: boolean
}

function MetaPill({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof FileText
  label: string
  value: string
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl bg-accent/60 px-3.5 py-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-card text-primary shadow-sm">
        <Icon className="size-4.5" />
      </span>
      <div className="flex flex-col">
        <span className="text-xs text-muted-foreground glass-text">{label}</span>
        <span className="font-heading text-sm font-bold text-foreground glass-text-strong">{value}</span>
      </div>
    </div>
  )
}

export function BookPreviewSheet({
  book,
  open,
  loading = false,
  onClose,
  onDownload,
  onToggleSave,
  onAddToCollection,
  onOpenDetail,
  saved,
}: BookPreviewSheetProps) {
  const { t, language } = useLanguage()
  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 500) onClose()
  }

  return (
    <AnimatePresence>
      {open && book && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm"
            aria-hidden
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('book.preview')}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 34 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.5 }}
            onDragEnd={handleDragEnd}
            className="glass-strong fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[70vh] w-full max-w-2xl flex-col rounded-t-[2rem] shadow-2xl"
          >
            {/* Drag handle */}
            <div className="flex shrink-0 cursor-grab flex-col items-center pt-3 active:cursor-grabbing">
              <span className="h-1.5 w-12 rounded-full bg-border" aria-hidden />
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              className="absolute end-4 top-4 grid size-9 place-items-center rounded-full bg-card/70 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-5" />
            </button>

            <div className="no-scrollbar flex flex-col gap-5 overflow-y-auto px-5 pb-4 pt-2">
              {/* Header: cover + title */}
              <div className="flex gap-4">
                <Image
                  src={book.cover || '/placeholder.svg'}
                  alt={t('book.cover_alt', { title: book.title })}
                  width={96}
                  height={128}
                  className="h-32 w-24 shrink-0 rounded-xl object-cover shadow-md ring-1 ring-border/60"
                />
                <div className="flex min-w-0 flex-col gap-1.5 pt-1">
                  <span
                    className="w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                    style={{ backgroundColor: book.categoryColor }}
                  >
                    {book.category}
                  </span>
                  <h2 className="font-heading text-xl font-extrabold leading-tight text-foreground text-balance glass-text-strong">
                    {book.title}
                  </h2>
                  <p className="text-sm text-muted-foreground glass-text">{book.author}</p>
                  <RatingDisplay
                    rating={book.rating}
                    reviewsCount={book.reviewsCount}
                    size="sm"
                    className="mt-0.5"
                  />
                </div>
              </div>

              {/* Synopsis */}
              {loading ? (
                <div className="flex flex-col gap-2" aria-busy="true">
                  <span className="h-4 w-full animate-pulse rounded bg-muted" />
                  <span className="h-4 w-11/12 animate-pulse rounded bg-muted" />
                  <span className="h-4 w-2/3 animate-pulse rounded bg-muted" />
                </div>
              ) : (
                <p className="text-[0.95rem] leading-relaxed text-foreground/80">
                  {book.synopsis}
                </p>
              )}

              {/* Metadata summary — T3.3: only pills backed by real API data */}
              {loading ? (
                <div className="grid grid-cols-2 gap-3" aria-busy="true">
                  <span className="h-14 animate-pulse rounded-2xl bg-muted" />
                  <span className="h-14 animate-pulse rounded-2xl bg-muted" />
                </div>
              ) : (
                (() => {
                  const pills = [
                    book.readingLevel ? { icon: BarChart3, label: t('explore.reading_level'), value: book.readingLevel } : null,
                    book.pages && book.pages > 0
                      ? { icon: FileText, label: t('book.pages'), value: `${book.pages.toLocaleString(getIntlLocale(language))} ${t('reader.page')}` }
                      : null,
                    book.fileSize ? { icon: HardDrive, label: t('explore.file_size'), value: book.fileSize } : null,
                  ].filter((p) => p !== null)
                  if (pills.length === 0) return null
                  return (
                    <div className="grid grid-cols-2 gap-3">
                      {pills.map((pill) => (
                        <MetaPill key={pill.label} icon={pill.icon} label={pill.label} value={pill.value} />
                      ))}
                    </div>
                  )
                })()
              )}

              {/* Tags */}
              {loading ? (
                <div className="flex flex-wrap gap-2" aria-busy="true">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-6 w-16 animate-pulse rounded-full bg-muted" />
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {book.tags.slice(0, 5).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-primary/8 px-3 py-1 text-xs font-medium text-primary"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <footer className="flex shrink-0 items-center gap-2.5 border-t border-border/60 px-5 py-4">
              <Button
                size="lg"
                className="flex-[2] gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={() => onDownload?.(book.id)}
              >
                <Download className="size-4.5" />
                {t('common.download')}
              </Button>
              <Button
                variant="outline"
                size="lg"
                className={cn('flex-1 gap-2', saved && 'border-secondary text-secondary')}
                onClick={() => onToggleSave?.(book.id)}
              >
                <Bookmark className={cn('size-4.5', saved && 'fill-secondary')} />
                {t('common.save')}
              </Button>
              {onAddToCollection && (
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t('library.add_to_collection')}
                  title={t('library.add_to_collection')}
                  className="shrink-0"
                  onClick={() => onAddToCollection(book.id)}
                >
                  <FolderPlus className="size-4.5" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="lg"
                className="flex-1 gap-1.5 text-primary hover:bg-primary/8"
                onClick={() => onOpenDetail?.(book.id)}
              >
                {t('book.details')}
                <ArrowLeft className="size-4.5" />
              </Button>
            </footer>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
