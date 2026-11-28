'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { ThumbsUp, Trash2 } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { StarRating } from './star-rating'
import type { Review } from './review-list'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardFooter } from '@/components/ui/card'

function formatDate(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(date))
}

export function ReviewCard({ review, onHelpful, onDelete, isOwn }: { review: Review; onHelpful?: (id: string) => void | Promise<void>; onDelete?: (id: string) => void | Promise<void>; isOwn?: boolean }) {
  const { t, language } = useLanguage()
  // The count comes from the store, which applies the optimistic increment
  // (and rolls it back on failure). The local flag only drives styling so the
  // +1 is never applied twice.
  const [marked, setMarked] = useState(false)
  const [pending, setPending] = useState(false)
  // Deleting a review is irreversible, so the trash button arms a two-step
  // confirm instead of firing the DELETE on the first click, and a failed
  // delete is surfaced rather than swallowed.
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const count = review.helpfulCount

  const handleHelpful = async () => {
    if (!onHelpful || marked || pending) return
    setPending(true)
    try {
      await onHelpful(review.id)
      setMarked(true)
    } catch {
      // Count was rolled back by the caller; nothing else to surface here.
    } finally {
      setPending(false)
    }
  }

  const handleDelete = async () => {
    if (!onDelete || deleting) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await onDelete(review.id)
    } catch {
      setDeleteError(t('reviews.delete_error'))
      setConfirmingDelete(false)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <motion.article
      variants={{
        hidden: { opacity: 0, y: 24 },
        show: { opacity: 1, y: 0 },
      }}
    >
      <Card className="glass">
        <CardContent>
          <header className="flex items-start gap-3">
        <Image
          src={review.avatar || '/placeholder.svg'}
          alt={review.name}
          width={48}
          height={48}
          className="size-12 shrink-0 rounded-full border-2 border-white object-cover shadow-sm"
        />
        <div className="flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-heading text-sm font-bold text-foreground glass-text-strong">
              {review.name}
            </h4>
            <time className="text-xs text-muted-foreground glass-text">
              {formatDate(review.date, getIntlLocale(language))}
            </time>
          </div>
          <StarRating value={review.rating} readOnly size={16} className="mt-1" />
          {/* Which book this review is about. The review API returns only
              book_id, so /reviews used to show anonymous text with no link
              back to the book. */}
          {review.book_id ? (
            <Link
              href={`/book/${review.book_id}`}
              className="mt-1 inline-block text-xs font-semibold text-primary underline-offset-2 hover:underline"
            >
              {review.book_title || `#${review.book_id}`}
            </Link>
          ) : null}
        </div>
          </header>

          <p className="mt-3 text-sm leading-relaxed text-foreground/90">
            {review.text}
          </p>
        </CardContent>

        <CardFooter className="flex items-center gap-3">
        <span className="text-xs text-muted-foreground glass-text">
          {t('reviews.helpful_question')}
        </span>
        <button
          type="button"
          onClick={handleHelpful}
          aria-pressed={marked}
          // Without this the button's accessible name was the count alone
          // ("12"), so a screen reader announced a number with no question.
          aria-label={`${t('reviews.helpful_question')} (${count})`}
          disabled={pending || marked}
          className={cn(
            'flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all duration-200 active:scale-95 disabled:cursor-default',
            marked
              ? 'border-secondary bg-secondary/10 text-secondary'
              : 'border-border bg-white/60 text-muted-foreground hover:border-secondary/50 hover:text-secondary',
          )}
        >
          <ThumbsUp
            className={cn('size-3.5', marked && 'fill-secondary')}
          />
          <span className="tabular-nums">{count.toLocaleString(getIntlLocale(language))}</span>
        </button>
        {isOwn && onDelete && !confirmingDelete && (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            aria-label={t('aria.delete_review')}
            data-testid="delete-review-arm"
            className="ml-auto flex items-center gap-1.5 rounded-full border border-destructive/30 bg-destructive/5 px-3 py-1 text-xs font-medium text-destructive transition-all duration-200 hover:bg-destructive/10 active:scale-95"
          >
            <Trash2 className="size-3.5" />
          </button>
        )}
        {isOwn && onDelete && confirmingDelete && (
          <span className="ml-auto flex items-center gap-2" data-testid="delete-review-confirm">
            <span className="text-xs font-medium text-destructive">
              {t('reviews.delete_confirm_title')}
            </span>
            <button
              type="button"
              onClick={() => { setConfirmingDelete(false); setDeleteError(null) }}
              disabled={deleting}
              className="rounded-full border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              aria-busy={deleting}
              className="rounded-full bg-destructive px-2.5 py-1 text-xs font-semibold text-destructive-foreground transition-colors hover:brightness-110 disabled:opacity-50"
            >
              {t('common.delete')}
            </button>
          </span>
        )}
        </CardFooter>
        {deleteError && (
          <p role="alert" className="px-6 pb-4 text-xs font-medium text-destructive">
            {deleteError}
          </p>
        )}
      </Card>
    </motion.article>
  )
}
