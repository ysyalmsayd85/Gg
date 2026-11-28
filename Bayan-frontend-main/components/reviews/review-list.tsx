'use client'

import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Star, TrendingUp, Clock } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { StarRating } from './star-rating'
import { ReviewCard } from './review-card'
export interface Review {
  id: string
  user_id?: string
  name: string
  avatar: string
  rating: number
  date: string
  text: string
  helpfulCount: number
  /** Carried through from the API so a card can name and link its book. */
  book_id?: string
  book_title?: string
}
import { cn } from '@/lib/utils'

type SortKey = 'helpful' | 'newest'

type ReviewListProps = {
  reviews: Review[]
  distribution: number[] // [1★, 2★, 3★, 4★, 5★]
  onHelpful?: (id: string) => void
  onDelete?: (id: string) => void
  currentUserId?: string
}

export function ReviewList({ reviews, distribution, onHelpful, onDelete, currentUserId }: ReviewListProps) {
  const { t, language } = useLanguage()
  const [sort, setSort] = useState<SortKey>('helpful')

  const total = distribution.reduce((a, b) => a + b, 0)
  const average = useMemo(() => {
    const sum = distribution.reduce((acc, count, i) => acc + count * (i + 1), 0)
    return total ? sum / total : 0
  }, [distribution, total])

  const sorted = useMemo(() => {
    const copy = [...reviews]
    if (sort === 'helpful') {
      copy.sort((a, b) => b.helpfulCount - a.helpfulCount)
    } else {
      copy.sort((a, b) => +new Date(b.date) - +new Date(a.date))
    }
    return copy
  }, [reviews, sort])

  return (
    <section aria-label={t('reviews.section_label')} className="flex flex-col gap-6">
      {/* Summary */}
      <div className="glass-strong grid gap-6 rounded-2xl p-6 sm:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-center justify-center gap-1 sm:border-l sm:border-border sm:pl-6">
          <span className="font-heading text-5xl font-extrabold text-foreground glass-text-strong">
            {average.toLocaleString(getIntlLocale(language), { maximumFractionDigits: 1 })}
          </span>
          <StarRating value={Math.round(average)} readOnly size={18} />
          <span className="text-xs text-muted-foreground glass-text">
            {t('reviews.count_label', { count: total.toLocaleString(getIntlLocale(language)) })}
          </span>
        </div>

        <div className="flex flex-col justify-center gap-2">
          {[5, 4, 3, 2, 1].map((stars) => {
            const count = distribution[stars - 1]
            const pct = total ? (count / total) * 100 : 0
            return (
              <div key={stars} className="flex items-center gap-3">
                <span className="flex w-10 items-center justify-end gap-1 text-xs font-medium text-muted-foreground glass-text">
                  {stars.toLocaleString(getIntlLocale(language))}
                  <Star className="size-3 fill-[var(--gold)] text-[var(--gold)]" />
                </span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <motion.div
                    initial={{ width: 0 }}
                    whileInView={{ width: `${pct}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                    className="h-full rounded-full bg-[var(--gold)]"
                  />
                </div>
                <span className="w-10 text-xs tabular-nums text-muted-foreground glass-text">
                  {count.toLocaleString(getIntlLocale(language))}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Sort controls */}
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-muted-foreground">
          {t('reviews.sort_label')}
        </span>
        {(
          [
            { key: 'helpful', label: t('reviews.sort_helpful'), icon: TrendingUp },
            { key: 'newest', label: t('reviews.sort_newest'), icon: Clock },
          ] as const
        ).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setSort(key)}
            className={cn(
              'flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200',
              sort === key
                ? 'bg-primary text-primary-foreground shadow-md'
                : 'glass text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {/* List */}
      <motion.div
        key={sort}
        initial="hidden"
        animate="show"
        variants={{
          show: { transition: { staggerChildren: 0.08 } },
        }}
        className="flex flex-col gap-4"
      >
        {sorted.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {t('reviews.empty_title')}
          </p>
        ) : (
          sorted.map((review) => (
            <ReviewCard key={review.id} review={review} onHelpful={onHelpful} onDelete={onDelete} isOwn={currentUserId ? review.user_id === currentUserId : false} />
          ))
        )}
      </motion.div>
    </section>
  )
}
