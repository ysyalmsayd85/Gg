'use client'

import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { motion } from 'framer-motion'
import { BookMarked } from 'lucide-react'
import { ReviewList } from '@/components/reviews/review-list'
import { useReviews } from '@/lib/hooks/use-reviews'
import { useLanguage } from '@/lib/hooks/use-language'
import { useAuthStore } from '@/lib/stores/auth-store'
import { authRedirectUrl } from '@/lib/utils/redirect'
import { isFeatureEnabled } from '@/lib/feature-flags'

function Spinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  )
}

function ReviewsContent() {
  const { t } = useLanguage()
  const userId = useAuthStore((s) => s.user?.id)
  const { reviews, distribution, error, onHelpful, onDelete } = useReviews()

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="glass-strong mb-8 flex flex-col items-center gap-3 rounded-3xl p-8 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary text-white shadow-lg">
          <BookMarked className="size-7" />
        </div>
        <h1 className="font-heading text-3xl font-extrabold text-foreground text-balance">
          {t('common.app_name')}
        </h1>
        <p className="max-w-md text-sm text-muted-foreground text-pretty">
          {t('reviews.page_subtitle')}
        </p>
      </header>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-center text-sm text-destructive"
        >
          {error}
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <ReviewList reviews={reviews} distribution={distribution} onHelpful={onHelpful} onDelete={onDelete} currentUserId={userId} />
      </motion.div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        {t('reviews.write_review_hint')}
      </p>
    </main>
  )
}

export default function Page() {
  const router = useRouter()
  const pathname = usePathname()
  const { t } = useLanguage()
  const { isAuthenticated, isInitialized } = useAuthStore()

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace(authRedirectUrl(pathname))
    }
  }, [isInitialized, isAuthenticated, router, pathname])

  if (!isInitialized || !isAuthenticated) {
    return <Spinner />
  }

  if (!isFeatureEnabled('REVIEWS')) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-muted-foreground">{t('common.feature_disabled')}</p>
      </main>
    )
  }

  return <ReviewsContent />
}
