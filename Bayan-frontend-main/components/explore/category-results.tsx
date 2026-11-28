'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Home, Loader2 } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { booksApi } from '@/lib/api/books'
import { getCategoryColors } from '@/lib/data/category-colors'
import type { BookOut } from '@/lib/types/api'
import { BookCard } from './book-card'
import type { Book } from '@/lib/types/explore'

function toBook(b: BookOut): Book {
  return {
    id: String(b.id),
    title: b.title,
    author: b.author,
    category: b.category_name || '',
    categoryColor: '#1D4ED8',
    cover: b.cover_url || '/placeholder.svg',
    rating: b.rating ?? 0,
    year: b.pub_year,
    saved: false,
  }
}

export function CategoryResults({
  categoryId,
  categoryName,
}: {
  categoryId: string
  categoryName: string
}) {
  const { t } = useLanguage()
  const router = useRouter()
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const colors = getCategoryColors(categoryName)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    booksApi.search({ category_id: parseInt(categoryId, 10), page_size: 50 })
      .then((res) => {
        if (!cancelled) setBooks(res.data.results.map(toBook))
      })
      .catch(() => {
        if (!cancelled) setError(t('explore.failed_load_books'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [categoryId, t])

  if (loading) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-5xl items-center justify-center px-4">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </main>
    )
  }

  if (error) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-5xl items-center justify-center px-4">
        <p className="text-destructive">{error}</p>
      </main>
    )
  }

  return (
    <main className="relative min-h-dvh">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 transition-all duration-700"
        style={{
          background: `radial-gradient(ellipse at 50% 0%, ${colors.gradientFrom}22 0%, transparent 60%)`,
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 opacity-30"
        style={{
          background: `linear-gradient(180deg, ${colors.gradientFrom}11 0%, transparent 40%)`,
        }}
      />

      <div className="mx-auto min-h-dvh w-full max-w-5xl px-4 py-6 sm:px-6">
        <motion.nav
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          className="mb-6 flex items-center gap-2 text-sm text-muted-foreground"
        >
          <button
            type="button"
            onClick={() => router.push('/explore')}
            className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
          >
            <Home className="size-3.5" />
            {t('explore.browse')}
          </button>
          <span className="text-muted-foreground/40">/</span>
          <span className="font-medium text-foreground">{categoryName}</span>
        </motion.nav>

        <motion.h1
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-8 font-heading text-2xl font-extrabold"
          style={{ color: colors.fg }}
        >
          {categoryName}
        </motion.h1>

        {books.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-muted-foreground">{t('explore.no_books_in_category')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {books.map((book, i) => (
              <motion.div
                key={book.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03, duration: 0.3, ease: 'easeOut' }}
              >
                <BookCard
                  book={book}
                  onOpen={(id) => router.push(`/book/${id}`)}
                />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
