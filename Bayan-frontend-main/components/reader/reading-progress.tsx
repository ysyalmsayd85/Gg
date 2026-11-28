"use client"

import { motion } from "framer-motion"
import { useLanguage } from '@/lib/hooks/use-language'

interface ReadingProgressProps {
  currentPage: number
  totalPages: number
  /** When false the bar softly dims so it stays unobtrusive while reading. */
  emphasized?: boolean
}

export function ReadingProgress({
  currentPage,
  totalPages,
  emphasized = false,
}: ReadingProgressProps) {
  const { t, direction } = useLanguage()
  // T2.3: guard against totalPages === 0 which previously rendered "NaN%".
  const progress = totalPages > 0 ? Math.min(100, Math.max(0, (currentPage / totalPages) * 100)) : 0

  return (
    <div
      dir={direction}
      className="fixed inset-x-0 bottom-0 z-30 h-[3px] w-full bg-border/40"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={totalPages}
      aria-valuenow={currentPage}
      aria-label={t('reader.reading_progress')}
    >
      <motion.div
        className="h-full rounded-l-full bg-primary"
        initial={false}
        animate={{
          width: `${progress}%`,
          opacity: emphasized ? 1 : 0.65,
        }}
        transition={{ duration: 0.4, ease: "easeOut" }}
      />
    </div>
  )
}
