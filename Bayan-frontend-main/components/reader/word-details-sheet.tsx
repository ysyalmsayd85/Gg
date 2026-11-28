'use client'

import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useLanguage } from '@/lib/hooks/use-language'
import { WordDetailsContent } from './word-details-content'
import type { TranslationState } from '@/lib/stores/reader-store'
import type { Chapter } from '@/lib/types/reader'

interface WordDetailsSheetProps {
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

export function WordDetailsSheet({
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
}: WordDetailsSheetProps) {
  const { t, direction } = useLanguage()

  return (
    <Sheet open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <SheetContent
        side="bottom"
        dir={direction}
        showCloseButton={false}
        className="max-h-[80vh] rounded-t-2xl"
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
        </div>

        <SheetHeader className="pb-2">
          <SheetTitle className="flex items-center justify-between">
            <span>{t('reader.word_details') ?? 'Word Details'}</span>
          </SheetTitle>
        </SheetHeader>

        {/* Scrollable content */}
        <div className="overflow-y-auto px-4 pb-8" style={{ maxHeight: 'calc(80vh - 80px)' }}>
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
      </SheetContent>
    </Sheet>
  )
}
