'use client'

import { motion } from 'framer-motion'
import { BookOpenCheck, Trophy, ArrowLeft } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'

interface ReviewCompleteProps {
  wordsReviewed: number
  correctCount: number
  totalWords: number
  onClose: () => void
}

export function ReviewComplete({ wordsReviewed, correctCount, totalWords, onClose }: ReviewCompleteProps) {
  const { t, direction } = useLanguage()
  const accuracy = wordsReviewed > 0 ? Math.round((correctCount / wordsReviewed) * 100) : 0

  return (
    <div dir={direction} className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col items-center gap-6 text-center"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.2 }}
          className="flex size-20 items-center justify-center rounded-full bg-primary/10"
        >
          <Trophy className="size-10 text-primary" />
        </motion.div>

        <div>
          <h2 className="text-2xl font-bold">{t('review.complete_title') ?? 'Session Complete!'}</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t('review.session_summary') ?? 'Great work on your review session!'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-6 rounded-2xl bg-muted/50 px-8 py-5">
          <div className="flex flex-col items-center">
            <BookOpenCheck className="mb-1 size-5 text-muted-foreground" />
            <span className="text-2xl font-bold">{wordsReviewed}</span>
            <span className="text-xs text-muted-foreground">{t('review.words_reviewed') ?? 'Reviewed'}</span>
          </div>
          <div className="flex flex-col items-center">
            <Trophy className="mb-1 size-5 text-muted-foreground" />
            <span className="text-2xl font-bold">{accuracy}%</span>
            <span className="text-xs text-muted-foreground">{t('review.accuracy') ?? 'Accuracy'}</span>
          </div>
          <div className="flex flex-col items-center">
            <BookOpenCheck className="mb-1 size-5 text-muted-foreground" />
            <span className="text-2xl font-bold">{totalWords}</span>
            <span className="text-xs text-muted-foreground">{t('review.total') ?? 'Total'}</span>
          </div>
        </div>

        <motion.button
          type="button"
          onClick={onClose}
          whileTap={{ scale: 0.97 }}
          className="mt-4 flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <ArrowLeft className="size-4" />
          {t('review.back_to_vocab') ?? 'Back to Vocabulary'}
        </motion.button>
      </motion.div>
    </div>
  )
}
