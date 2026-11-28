'use client'

import { motion } from 'framer-motion'
import { Zap } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'

interface ReviewButtonProps {
  dueCount: number
  onClick: () => void
}

export function ReviewButton({ dueCount, onClick }: ReviewButtonProps) {
  const { t } = useLanguage()

  if (dueCount === 0) return null

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-lg transition-colors hover:bg-primary/90"
    >
      <Zap className="size-4" />
      {t('review.start') ?? 'Start Review'}
      <span className="ml-1 inline-flex size-5 items-center justify-center rounded-full bg-primary-foreground/20 text-xs font-bold">
        {dueCount}
      </span>
    </motion.button>
  )
}
