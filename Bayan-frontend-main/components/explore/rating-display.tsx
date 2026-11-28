'use client'

import { Star, StarHalf } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'

type RatingDisplayProps = {
  rating: number // 0..5
  reviewsCount?: number
  max?: number
  size?: 'sm' | 'md' | 'lg'
  showValue?: boolean
  className?: string
}

const sizeMap = {
  sm: { star: 'size-3.5', value: 'text-sm', reviews: 'text-xs' },
  md: { star: 'size-4.5', value: 'text-base', reviews: 'text-sm' },
  lg: { star: 'size-5.5', value: 'text-lg', reviews: 'text-sm' },
}

export function RatingDisplay({
  rating,
  reviewsCount,
  max = 5,
  size = 'md',
  showValue = true,
  className,
}: RatingDisplayProps) {
  const { t, language } = useLanguage()
  const s = sizeMap[size]
  const full = Math.floor(rating)
  const hasHalf = rating - full >= 0.25 && rating - full < 0.75
  const roundedUp = rating - full >= 0.75

  return (
    <div className={cn('flex items-center gap-2', className)} dir="ltr">
      <div
        className="flex items-center gap-0.5"
        role="img"
        aria-label={t('explore.rating_label', { rating: rating.toFixed(1), max })}
      >
        {Array.from({ length: max }).map((_, i) => {
          const index = i + 1
          const isFull = index <= full || (roundedUp && index === full + 1)
          const isHalf = hasHalf && index === full + 1
          if (isHalf) {
            return (
              <span key={i} className="relative">
                <Star className={cn(s.star, 'text-amber-400')} />
                <StarHalf
                  className={cn(s.star, 'absolute inset-0 fill-amber-400 text-amber-400')}
                />
              </span>
            )
          }
          return (
            <Star
              key={i}
              className={cn(
                s.star,
                isFull ? 'fill-amber-400 text-amber-400' : 'fill-muted text-muted',
              )}
            />
          )
        })}
      </div>

      {showValue && (
        <span className={cn('font-heading font-bold text-foreground', s.value)}>
          {rating.toFixed(1)}
        </span>
      )}

      {typeof reviewsCount === 'number' && (
        <span className={cn('text-muted-foreground', s.reviews)} dir="rtl">
          ({reviewsCount.toLocaleString(getIntlLocale(language))} {t('library.sort_rating')})
        </span>
      )}
    </div>
  )
}
