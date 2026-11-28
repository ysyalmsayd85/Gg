'use client'

import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useLanguage } from '@/lib/hooks/use-language'
import { useVocabularyStore } from '@/lib/stores/vocabulary-store'
import { useVocabulary } from '@/lib/hooks/use-vocabulary'
import { EmptyState } from '@/components/ui/empty-state'
import { VocabularyStatsBar } from './vocabulary-stats-bar'
import { VocabularyFilters } from './vocabulary-filters'
import { VocabularyWordCard } from './vocabulary-word-card'
import { ReviewButton } from './review-button'
import { ReviewSession } from '@/components/reader/review-session'
import { WordDetailsPanel } from '@/components/reader/word-details-panel'
import type { VocabularyWord } from '@/lib/types/vocabulary'

export function VocabularyPage() {
  const { t, direction } = useLanguage()
  const router = useRouter()
  const stats = useVocabularyStore((s) => s.stats)
  const loading = useVocabularyStore((s) => s.loading)
  const getFilteredWords = useVocabularyStore((s) => s.getFilteredWords)
  const { removeWord, fetchDueWords } = useVocabulary()
  const [detailsWord, setDetailsWord] = useState<VocabularyWord | null>(null)
  const [reviewWords, setReviewWords] = useState<VocabularyWord[]>([])
  const [reviewOpen, setReviewOpen] = useState(false)

  const filteredWords = getFilteredWords()

  const handleRemove = useCallback(
    async (id: string) => {
      const confirmed = window.confirm(t('vocab.confirm_delete') ?? 'Remove this word from vocabulary?')
      if (!confirmed) return
      await removeWord(id)
      toast.success(t('vocab.word_removed') ?? 'Word removed')
    },
    [removeWord, t],
  )

  const handleDetails = useCallback((word: VocabularyWord) => {
    setDetailsWord(word)
  }, [])

  const handleStartReview = useCallback(async () => {
    const due = await fetchDueWords(20)
    if (due.length === 0) {
      toast.info(t('review.no_due') ?? 'No words due for review')
      return
    }
    setReviewWords(due)
    setReviewOpen(true)
  }, [fetchDueWords, t])

  const handleReviewClose = useCallback(() => {
    setReviewOpen(false)
    setReviewWords([])
  }, [])

  if (reviewOpen) {
    return <ReviewSession words={reviewWords} onClose={handleReviewClose} />
  }

  return (
    <div dir={direction} className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="rounded-lg p-1.5 transition-colors hover:bg-muted"
            aria-label={t('common.back') ?? 'Back'}
          >
            <ArrowLeft className="size-5" />
          </button>
          <h1 className="text-lg font-bold">{t('vocab.title') ?? 'Vocabulary'}</h1>
        </div>
      </div>

      <div className="mx-auto max-w-2xl px-4 py-4 space-y-4">
        {/* Stats */}
        <VocabularyStatsBar stats={stats} />

        {/* Review CTA */}
        <ReviewButton dueCount={stats.due} onClick={handleStartReview} />

        {/* Filters */}
        <VocabularyFilters />

        {/* Word list */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : filteredWords.length === 0 ? (
          <EmptyState
            title={t('vocab.empty_title') ?? 'No words yet'}
            description={t('vocab.empty_desc') ?? 'Start reading and tap words to save them to your vocabulary.'}
          />
        ) : (
          <div className="space-y-3 pb-24">
            {filteredWords.map((word) => (
              <VocabularyWordCard
                key={word.id}
                word={word}
                onDetails={handleDetails}
                onRemove={handleRemove}
              />
            ))}
          </div>
        )}
      </div>

      {/* Word details panel (desktop only) */}
      {detailsWord && (
        <WordDetailsPanel
          open
          translation={{
            selectedText: detailsWord.word,
            translatedText: detailsWord.translation,
            isTranslating: false,
            error: null,
            sourceLanguage: detailsWord.sourceLanguage,
            phonetic: detailsWord.phonetic,
            partOfSpeech: detailsWord.partOfSpeech,
            audioUrls: detailsWord.audioUrls,
          }}
          bookTitle={detailsWord.bookTitle ?? ''}
          sentence={detailsWord.sentence}
          page={detailsWord.page}
          isSaved
          onGoToReview={() => {
            setDetailsWord(null)
            handleStartReview()
          }}
          onClose={() => setDetailsWord(null)}
        />
      )}
    </div>
  )
}
