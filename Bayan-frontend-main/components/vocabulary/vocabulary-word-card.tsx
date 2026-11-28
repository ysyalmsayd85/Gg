'use client'

import { useCallback } from 'react'
import { BookOpen, Clock, Trash2 } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { PronunciationButton } from '@/components/reader/pronunciation-button'
import { Badge } from '@/components/ui/badge'
import type { VocabularyWord, LearningStatus } from '@/lib/types/vocabulary'

interface VocabularyWordCardProps {
  word: VocabularyWord
  onDetails: (word: VocabularyWord) => void
  onRemove: (id: string) => void
}

const STATUS_CONFIG: Record<LearningStatus, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; className: string }> = {
  new: { label: 'New', variant: 'secondary', className: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
  learning: { label: 'Learning', variant: 'secondary', className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
  due: { label: 'Due', variant: 'secondary', className: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400' },
  difficult: { label: 'Difficult', variant: 'secondary', className: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
  mastered: { label: 'Mastered', variant: 'secondary', className: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
}

function formatNextReview(dateStr: string, locale: string): string {
  const now = new Date()
  const date = new Date(dateStr)
  const diffMs = date.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays <= 0) return 'Now'
  if (diffDays === 1) return 'Tomorrow'
  if (diffDays < 7) return `${diffDays} days`
  return date.toLocaleDateString(locale)
}

export function VocabularyWordCard({ word, onDetails, onRemove }: VocabularyWordCardProps) {
  const { t, language } = useLanguage()
  const statusConfig = STATUS_CONFIG[word.status]

  const handleRemove = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      onRemove(word.id)
    },
    [word.id, onRemove],
  )

  const handleDetails = useCallback(() => {
    onDetails(word)
  }, [word, onDetails])

  return (
    <div data-testid="vocab-word-card" className="rounded-xl border bg-card p-4 transition-colors hover:bg-accent/50">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-bold">{word.word}</p>
            <Badge variant="secondary" className={`shrink-0 ${statusConfig.className}`}>
              {statusConfig.label}
            </Badge>
          </div>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">{word.translation}</p>
          {word.phonetic && (
            <p className="mt-0.5 text-xs text-muted-foreground">{word.phonetic}</p>
          )}
        </div>
        <PronunciationButton
          text={word.word}
          language={word.sourceLanguage}
          audioUrls={word.audioUrls}
          size="sm"
        />
      </div>

      {(word.bookTitle || word.page) && (
        <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
          {word.bookTitle && (
            <span className="flex items-center gap-1 truncate">
              <BookOpen className="size-3 shrink-0" />
              <span className="truncate">{word.bookTitle}</span>
            </span>
          )}
          {word.page && (
            <span className="flex items-center gap-1 shrink-0">
              <span>p.{word.page}</span>
            </span>
          )}
        </div>
      )}

      <div className="mt-2 flex items-center justify-between">
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="size-3" />
          {t('vocab.next_review') ?? 'Next review'}: {formatNextReview(word.srs.nextReview, getIntlLocale(language))}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleDetails}
            className="rounded-md p-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label={t('reader.word_details') ?? 'Details'}
          >
            <BookOpen className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRemove}
            className="rounded-md p-1.5 text-xs text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            aria-label={t('common.delete') ?? 'Delete'}
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
