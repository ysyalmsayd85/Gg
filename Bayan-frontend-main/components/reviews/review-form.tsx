'use client'

import { useState } from 'react'
import { Send, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { StarRating } from './star-rating'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardFooter } from '@/components/ui/card'

type SubmitData = { rating: number; text: string; book_id: string }

type ReviewFormProps = {
  maxLength?: number
  minLength?: number
  bookId?: string
  onSubmit?: (data: SubmitData) => void | Promise<void>
}

export function ReviewForm({
  maxLength = 500,
  minLength = 10,
  bookId,
  onSubmit,
}: ReviewFormProps) {
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const [touched, setTouched] = useState(false)
  const [status, setStatus] = useState<'idle' | 'pending' | 'success' | 'error'>('idle')

  const remaining = maxLength - text.length
  const ratingError = rating === 0
  const textError = text.trim().length < minLength
  const isValid = !ratingError && !textError

  const { t } = useLanguage()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!isValid || !bookId || !onSubmit || status === 'pending') return

    // Keep the user's input until the request actually succeeds so a failure
    // never loses what they typed.
    setStatus('pending')
    try {
      await onSubmit({ rating, text: text.trim(), book_id: bookId })
      setStatus('success')
      setRating(0)
      setText('')
      setTouched(false)
      setTimeout(() => setStatus('idle'), 2500)
    } catch {
      setStatus('error')
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={t('reviews.form_aria_label')}
    >
      <Card className="glass">
        <CardContent>
        <h3 className="mb-1 font-heading text-lg font-bold text-foreground glass-text-strong">
          {t('reviews.share_review')}
        </h3>
        <p className="mb-4 text-sm text-muted-foreground glass-text">
          {t('reviews.form_description')}
        </p>

        <div className="mb-4">
        <span className="mb-2 block text-sm font-medium text-foreground glass-text-strong">
          {t('reviews.your_rating')}
        </span>
        <StarRating value={rating} onChange={setRating} size={30} />
        {touched && ratingError && (
          <p className="mt-2 flex items-center gap-1 text-xs font-medium text-destructive">
            <AlertCircle className="size-3.5" />
            {t('reviews.rating_required')}
          </p>
        )}
      </div>

      <div className="mb-2">
        <label
          htmlFor="review-text"
          className="mb-2 block text-sm font-medium text-foreground glass-text-strong"
        >
          {t('reviews.your_review')}
        </label>
        <textarea
          id="review-text"
          value={text}
          maxLength={maxLength}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => setTouched(true)}
          rows={4}
          placeholder={t('reviews.review_placeholder')}
          className={cn(
            'w-full resize-none rounded-xl border bg-white/70 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2',
            touched && textError
              ? 'border-destructive focus:ring-destructive/40'
              : 'border-border focus:ring-primary/40',
          )}
        />
        <div className="mt-1.5 flex items-center justify-between">
          {touched && textError ? (
            <p className="flex items-center gap-1 text-xs font-medium text-destructive">
              <AlertCircle className="size-3.5" />
              {t('reviews.min_length_error', { min: minLength })}
            </p>
          ) : (
            <span />
          )}
          <span
            className={cn(
              'text-xs tabular-nums glass-text',
              remaining < 40 ? 'text-flame' : 'text-muted-foreground',
            )}
          >
            {`${text.length} / ${maxLength}`}
          </span>
        </div>
      </div>
        </CardContent>

        <CardFooter>
          <div className="w-full">
            <button
              type="submit"
              disabled={status === 'pending' || status === 'success'}
              aria-busy={status === 'pending'}
              className={cn(
                'flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 font-heading text-sm font-bold text-primary-foreground shadow-lg transition-all duration-200',
                status === 'success'
                  ? 'bg-secondary'
                  : status === 'pending'
                    ? 'bg-primary/80'
                    : 'bg-primary hover:brightness-110 active:scale-[0.98]',
              )}
            >
              {status === 'success' ? (
                <>
                  <CheckCircle2 className="size-4" />
                  {t('reviews.submitted')}
                </>
              ) : status === 'pending' ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {t('reviews.submitting')}
                </>
              ) : (
                <>
                  <Send className="size-4" />
                  {t('reviews.submit')}
                </>
              )}
            </button>
            {status === 'error' && (
              <p
                role="alert"
                className="mt-2 flex items-center justify-center gap-1 text-xs font-medium text-destructive"
              >
                <AlertCircle className="size-3.5" />
                {t('reviews.submit_error')}
              </p>
            )}
          </div>
        </CardFooter>
      </Card>
    </form>
  )
}
