'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Loader2, Sparkles, Eye } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { useAuthStore } from '@/lib/stores/auth-store'
import { recommendationsApi, type RecommendedBook } from '@/lib/api/recommendations'
import { staggerContainer, fadeUp } from '@/lib/motion'

export function RecommendationsScreen() {
  const { t } = useLanguage()
  const router = useRouter()
  const { isAuthenticated, isInitialized } = useAuthStore()
  const [books, setBooks] = useState<RecommendedBook[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const result = await recommendationsApi.get(24)
      setBooks(result)
    } catch {
      setError(true)
    } finally {
      setLoaded(true)
      setLoading(false)
    }
  }, [])

  // Auth-gated like the rest of the reader experience; the /recommendations
  // endpoint degrades to a popularity fallback for anonymous callers.
  const allowed = isInitialized && isAuthenticated

  useEffect(() => {
    if (allowed && !loaded) {
      void load()
    }
  }, [allowed, loaded, load])

  if (!allowed) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center bg-background px-4">
        <div className="text-center">
          <p className="text-muted-foreground">{t('recommendations.requires_auth')}</p>
          <button
            type="button"
            onClick={() => router.push('/auth')}
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110"
          >
            {t('recommendations.go_to_login')}
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <motion.div
          initial="hidden"
          animate="show"
          variants={staggerContainer}
          className="flex flex-col gap-8"
        >
          <motion.header variants={fadeUp} className="flex flex-col items-start gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Sparkles className="size-3.5" />
              {t('recommendations.badge')}
            </span>
            <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">
              {t('recommendations.title')}
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
              {t('recommendations.subtitle')}
            </p>
            {loading && !loaded && (
              <span className="mt-1 inline-flex items-center gap-2 text-sm text-muted-foreground" role="status">
                <Loader2 className="size-4 animate-spin text-primary" />
                {t('recommendations.loading')}
              </span>
            )}
          </motion.header>

          {error ? (
            <motion.div variants={fadeUp} className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-6 text-center">
              <p className="text-sm text-destructive">{t('recommendations.load_error')}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-3 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
              >
                {t('recommendations.retry')}
              </button>
            </motion.div>
          ) : (
            <motion.div
              variants={fadeUp}
              className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
            >
              {books.map((book) => (
                <RecommendationsCard key={book.id} book={book} />
              ))}
            </motion.div>
          )}
        </motion.div>
      </div>
    </main>
  )
}

function RecommendationsCard({ book }: { book: RecommendedBook }) {
  const { t, language } = useLanguage()
  return (
    // R5-02: this card navigates to the book, so it is a real link. As a
    // <button onClick={router.push}> it advertised "button" to assistive tech
    // and had no href, so middle-click / open-in-new-tab / "copy link" and the
    // browser's own link affordances were all unavailable — and no
    // `a[href^="/book/"]` existed for the grid to be verified against. This
    // matches how every other book card in the app (reviews, submissions,
    // ingest jobs) already links to a book.
    <Link
      href={`/book/${book.id}`}
      className="group flex flex-col items-start gap-2 rounded-2xl p-1 text-start transition-transform duration-200 ease-out hover:-translate-y-1"
      aria-label={t('book.open_book', { title: book.title })}
    >
      <div
        className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl shadow-lg transition-shadow duration-200 group-hover:shadow-xl"
        style={{ backgroundImage: `linear-gradient(150deg, ${book.colorFrom}, ${book.colorTo})` }}
      >
        <span
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-white/10"
        />
        <div className="absolute inset-0 flex flex-col justify-between p-3">
          <span className="w-fit rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
            {book.category}
          </span>
          <h3 className="line-clamp-4 text-pretty text-sm font-bold leading-snug text-white drop-shadow">
            {book.title}
          </h3>
        </div>
      </div>
      <h4 className="w-full truncate text-sm font-semibold text-card-foreground">{book.title}</h4>
      <div className="flex w-full items-center justify-between gap-2">
        <p className="truncate text-xs text-muted-foreground">{book.author}</p>
        {book.views > 0 && (
          <span
            className="flex shrink-0 items-center gap-0.5 text-[10px] font-medium text-muted-foreground"
            suppressHydrationWarning
          >
            <Eye className="size-3" />
            {book.views.toLocaleString(getIntlLocale(language))}
          </span>
        )}
      </div>
    </Link>
  )
}