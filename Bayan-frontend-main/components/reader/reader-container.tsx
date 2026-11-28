'use client'

import { FileText, AlertCircle } from 'lucide-react'
import { useReader } from '@/lib/hooks/use-reader'
import { useReadingSync } from '@/lib/hooks/use-reading-sync'
import { useLanguage } from '@/lib/hooks/use-language'
import { ReaderScreen } from './reader-screen'

export function ReaderContainer({ bookId }: { bookId: string | null }) {
  const {
    book,
    paragraphs,
    pages,
    chapters,
    bookmarks,
    notes,
    presets,
    loading,
    extracting,
    extractionProgress,
    extractionEta,
    error,
    addBookmark,
    removeBookmark,
    addNote,
    addHighlight,
    updateNoteColor,
    removeNote,
    goToPage,
    setCurrentPage,
  } = useReader(bookId)
  const { t } = useLanguage()

  // T2.2: Keeps per-book reading progress in sync via debounced PUT to the server.
  useReadingSync()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (extracting) {
    // FP-1.4: when the backend reports progress, show a determinate live bar
    // (with ETA); otherwise keep an indeterminate state. Never a bare spinner.
    const progress =
      extractionProgress != null ? Math.min(100, Math.max(0, Math.round(extractionProgress))) : null
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-secondary/10">
          <FileText className="size-8 text-secondary" />
        </div>
        <h2 className="font-heading text-xl font-bold text-foreground">{t('reader.loading_title')}</h2>
        <p className="max-w-xs text-sm text-muted-foreground">
          {t('reader.loading_desc')}
        </p>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress ?? undefined}
          className="h-1.5 w-48 overflow-hidden rounded-full bg-accent/30"
        >
          {progress != null ? (
            <div
              className="h-full rounded-full bg-secondary transition-[width] duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          ) : (
            <div className="h-full w-1/3 animate-pulse rounded-full bg-secondary" />
          )}
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {progress != null ? t('reader.extracting_progress', { percent: progress }) : ''}
          {progress != null && extractionEta != null && extractionEta > 0
            ? ` · ${t('reader.extracting_eta', { seconds: extractionEta })}`
            : ''}
        </p>
      </div>
    )
  }

  if (error || !book) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
        <AlertCircle className="size-12 text-destructive" />
        <p className="max-w-sm text-balance leading-relaxed text-muted-foreground">
          {error || t('reader.load_error')}
        </p>
      </div>
    )
  }

  // T2.3: content loaded but has zero paragraphs — show a proper empty state
  // instead of a reader whose pagination renders "NaN%".
  if (paragraphs.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-secondary/10">
          <FileText className="size-8 text-secondary" />
        </div>
        <h2 className="font-heading text-xl font-bold text-foreground">{t('reader.empty_content_title')}</h2>
        <p className="max-w-sm text-balance leading-relaxed text-muted-foreground">
          {t('reader.empty_content_desc')}
        </p>
      </div>
    )
  }

  return (
    <ReaderScreen
      book={book}
      paragraphs={paragraphs}
      pages={pages}
      chapters={chapters}
      bookmarks={bookmarks}
      notes={notes}
      presets={presets}
      bookId={bookId ?? undefined}
      onAddBookmark={() => addBookmark()}
      onRemoveBookmark={removeBookmark}
      onAddNote={addNote}
      onAddHighlight={addHighlight}
      onUpdateNoteColor={updateNoteColor}
      onRemoveNote={removeNote}
      onGoToPage={goToPage}
      onSetCurrentPage={setCurrentPage}
    />
  )
}