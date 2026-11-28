'use client'

import { useState, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, ChevronRight } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { useVocabulary } from '@/lib/hooks/use-vocabulary'
import { PronunciationButton } from '@/components/reader/pronunciation-button'
import { ReviewComplete } from '@/components/vocabulary/review-complete'
import type { VocabularyWord, SrsAnswer } from '@/lib/types/vocabulary'

interface ReviewSessionProps {
  words: VocabularyWord[]
  onClose: () => void
}

const ANSWER_BUTTONS: { key: SrsAnswer; colorClass: string }[] = [
  { key: 'again', colorClass: 'bg-red-500 hover:bg-red-600 text-white' },
  { key: 'hard', colorClass: 'bg-orange-500 hover:bg-orange-600 text-white' },
  { key: 'good', colorClass: 'bg-green-500 hover:bg-green-600 text-white' },
  { key: 'easy', colorClass: 'bg-blue-500 hover:bg-blue-600 text-white' },
]

export function ReviewSession({ words, onClose }: ReviewSessionProps) {
  const { t, direction } = useLanguage()
  const { submitReview } = useVocabulary()
  const [currentIndex, setCurrentIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [reviewedCount, setReviewedCount] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [completed, setCompleted] = useState(false)
  const [animating, setAnimating] = useState(false)

  const currentWord = words[currentIndex]
  const totalWords = words.length
  const progress = totalWords > 0 ? ((currentIndex + (revealed ? 1 : 0)) / totalWords) * 100 : 0

  const handleShowAnswer = useCallback(() => {
    setRevealed(true)
  }, [])

  const handleAnswer = useCallback(
    async (answer: SrsAnswer) => {
      if (!currentWord || animating) return
      setAnimating(true)
      await submitReview(currentWord.id, answer)
      setReviewedCount((c) => c + 1)
      if (answer !== 'again') setCorrectCount((c) => c + 1)
      setTimeout(() => {
        if (currentIndex + 1 < totalWords) {
          setCurrentIndex((i) => i + 1)
          setRevealed(false)
        } else {
          setCompleted(true)
        }
        setAnimating(false)
      }, 300)
    },
    [currentWord, currentIndex, totalWords, submitReview, animating],
  )

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (!revealed && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        handleShowAnswer()
        return
      }
      if (revealed) {
        const keyMap: Record<string, SrsAnswer> = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' }
        if (keyMap[e.key]) {
          e.preventDefault()
          handleAnswer(keyMap[e.key])
        }
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [revealed, onClose, handleShowAnswer, handleAnswer])

  if (completed) {
    return (
      <ReviewComplete
        wordsReviewed={reviewedCount}
        correctCount={correctCount}
        totalWords={totalWords}
        onClose={onClose}
      />
    )
  }

  if (!currentWord) return null

  return (
    <div dir={direction} className="fixed inset-0 z-50 flex flex-col bg-background">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="text-sm text-muted-foreground">
          {t('review.progress') ?? 'Progress'}: {currentIndex + 1}/{totalWords}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 transition-colors hover:bg-muted"
          aria-label={t('common.close') ?? 'Close'}
        >
          <X className="size-5" />
        </button>
      </div>

      {/* Progress bar */}
      <div className="h-1 w-full bg-muted">
        <motion.div
          className="h-full bg-primary"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>

      {/* Content */}
      <div className="flex flex-1 items-center justify-center px-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentWord.id + (revealed ? '-revealed' : '')}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
            className="flex w-full max-w-md flex-col items-center gap-6 text-center"
          >
            {/* Word */}
            <div className="flex items-center gap-3">
              <h2 className="text-3xl font-bold">{currentWord.word}</h2>
              <PronunciationButton
                text={currentWord.word}
                language={currentWord.sourceLanguage}
                audioUrls={currentWord.audioUrls}
                size="sm"
              />
            </div>

            {/* Phonetic + POS */}
            {(currentWord.phonetic || currentWord.partOfSpeech) && (
              <p className="text-sm text-muted-foreground">
                {currentWord.phonetic && <span>{currentWord.phonetic}</span>}
                {currentWord.phonetic && currentWord.partOfSpeech && <span className="mx-2">|</span>}
                {currentWord.partOfSpeech && <span>{currentWord.partOfSpeech}</span>}
              </p>
            )}

            {/* Context sentence */}
            {currentWord.sentence && (
              <div className="rounded-xl bg-muted/50 px-4 py-3 text-sm italic text-muted-foreground">
                &ldquo;{currentWord.sentence}&rdquo;
                {currentWord.bookTitle && (
                  <span className="mt-1 block text-xs not-italic opacity-70">
                    — {currentWord.bookTitle}
                    {currentWord.page ? `, p.${currentWord.page}` : ''}
                  </span>
                )}
              </div>
            )}

            {/* Show Answer or Translation */}
            {!revealed ? (
              <button
                type="button"
                onClick={handleShowAnswer}
                className="mt-4 flex items-center gap-2 rounded-xl border px-6 py-3 text-sm font-medium transition-colors hover:bg-muted"
              >
                {t('review.show_answer') ?? 'Show Answer'}
                <ChevronRight className="size-4" />
              </button>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full space-y-6"
              >
                <p className="text-2xl font-semibold text-primary">{currentWord.translation}</p>

                {/* Rating buttons */}
                <div className="grid grid-cols-4 gap-2">
                  {ANSWER_BUTTONS.map((btn) => (
                    <button
                      key={btn.key}
                      type="button"
                      onClick={() => handleAnswer(btn.key)}
                      className={`rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${btn.colorClass}`}
                      aria-label={t(`review.${btn.key}`) ?? btn.key}
                    >
                      {t(`review.${btn.key}`) ?? btn.key}
                    </button>
                  ))}
                </div>

                <p className="text-[10px] text-muted-foreground">
                  1=Again  2=Hard  3=Good  4=Easy
                </p>
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
