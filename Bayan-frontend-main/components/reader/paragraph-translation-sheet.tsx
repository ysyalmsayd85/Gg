'use client'

import { Languages, Loader2, RotateCcw } from 'lucide-react'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useLanguage } from '@/lib/hooks/use-language'

interface ParagraphTranslationSheetProps {
  open: boolean
  paragraphText: string
  targetLabel?: string
  translatedText: string
  isTranslating: boolean
  error?: string | null
  onClose: () => void
  onRetry?: () => void
}

export function ParagraphTranslationSheet({
  open,
  paragraphText,
  targetLabel,
  translatedText,
  isTranslating,
  error,
  onClose,
  onRetry,
}: ParagraphTranslationSheetProps) {
  const { t, direction } = useLanguage()

  return (
    <Sheet open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <SheetContent
        side="bottom"
        dir={direction}
        showCloseButton={false}
        className="max-h-[70vh] rounded-t-2xl"
      >
        <div className="flex justify-center pt-3 pb-1">
          <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
        </div>

        <SheetHeader className="pb-3">
          <SheetTitle className="flex items-center gap-2">
            <Languages className="size-4" />
            <span>{t('reader.translate_paragraph') ?? 'Translate paragraph'}</span>
            {targetLabel ? (
              <span className="ms-auto text-xs font-normal text-muted-foreground">
                {targetLabel}
              </span>
            ) : null}
          </SheetTitle>
        </SheetHeader>

        <div className="overflow-y-auto px-4 pb-8" style={{ maxHeight: 'calc(70vh - 96px)' }}>
          {isTranslating ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              <span>{t('reader.translating') ?? 'Translating…'}</span>
            </div>
          ) : error ? (
            <div className="space-y-3">
              <p className="text-sm text-destructive">{error}</p>
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted"
                >
                  <RotateCcw className="size-3.5" />
                  {t('common.retry') ?? 'Retry'}
                </button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm leading-relaxed text-card-foreground">
                {paragraphText}
              </div>
              <div className="rounded-xl bg-primary/5 p-4 text-sm leading-relaxed text-card-foreground">
                {translatedText || paragraphText}
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
