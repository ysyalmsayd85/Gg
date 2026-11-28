'use client'

import { useState } from 'react'
import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'

type StarRatingProps = {
  value: number
  onChange?: (value: number) => void
  readOnly?: boolean
  size?: number
  className?: string
  showValue?: boolean
}

export function StarRating({
  value,
  onChange,
  readOnly = false,
  size = 24,
  className,
  showValue = false,
}: StarRatingProps) {
  const { t, language } = useLanguage()
  const [hover, setHover] = useState<number | null>(null)
  const active = hover ?? value

  return (
    <div className={cn('flex items-center gap-1', className)} dir="ltr">
      <div
        className="flex items-center gap-1"
        role={readOnly ? 'img' : 'radiogroup'}
        aria-label={t('reviews.rating_aria', { value, max: 5 })}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= active
          return (
            <button
              key={star}
              type="button"
              disabled={readOnly}
              onClick={() => onChange?.(star)}
              onMouseEnter={() => !readOnly && setHover(star)}
              onMouseLeave={() => !readOnly && setHover(null)}
              aria-label={t('reviews.star_aria', { count: star })}
              className={cn(
                'transition-transform duration-150',
                !readOnly && 'cursor-pointer hover:scale-125 active:scale-95',
                readOnly && 'cursor-default',
              )}
            >
              <Star
                style={{ width: size, height: size }}
                className={cn(
                  'transition-colors duration-150',
                  filled
                    ? 'fill-[var(--gold)] text-[var(--gold)]'
                    : 'fill-transparent text-muted-foreground/40',
                )}
              />
            </button>
          )
        })}
      </div>
      {showValue && (
        <span className="mr-1 font-heading text-sm font-bold text-foreground">
          {value.toLocaleString(getIntlLocale(language))}
        </span>
      )}
    </div>
  )
}
