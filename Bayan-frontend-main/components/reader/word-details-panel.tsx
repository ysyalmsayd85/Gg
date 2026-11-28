'use client'

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useLanguage } from '@/lib/hooks/use-language'
import { WordDetailsContent } from './word-details-content'
import type { TranslationState } from '@/lib/stores/reader-store'
import type { Chapter } from '@/lib/types/reader'

interface WordDetailsPanelProps {
  open: boolean
  translation: TranslationState
  bookTitle: string
  bookAuthor?: string
  sentence?: string
  chapter?: Chapter | null
  page?: number
  isSaved?: boolean
  saving?: boolean
  onSave?: () => void
  onRetry?: () => void
  onGoToReview?: () => void
  onClose: () => void
}

export function WordDetailsPanel({
  open,
  translation,
  bookTitle,
  bookAuthor,
  sentence,
  chapter,
  page,
  isSaved,
  saving,
  onSave,
  onRetry,
  onGoToReview,
  onClose,
}: WordDetailsPanelProps) {
  const { t, direction } = useLanguage()

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent
        dir={direction}
        showCloseButton
        className="sm:max-w-md max-h-[85vh] overflow-hidden p-0"
      >
        <DialogHeader className="px-4 pt-4 pb-2">
          <DialogTitle>{t('reader.word_details') ?? 'Word Details'}</DialogTitle>
        </DialogHeader>

        {/* Scrollable content */}
        <div className="overflow-y-auto px-4 pb-4" style={{ maxHeight: 'calc(85vh - 60px)' }}>
          <WordDetailsContent
            translation={translation}
            bookTitle={bookTitle}
            bookAuthor={bookAuthor}
            sentence={sentence}
            chapter={chapter}
            page={page}
            isSaved={isSaved}
            saving={saving}
            onSave={onSave}
            onRetry={onRetry}
            onGoToReview={onGoToReview}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
