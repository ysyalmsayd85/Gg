'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Loader2, BookOpen, AlertTriangle } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { booksApi } from '@/lib/api/books'
import { BookCard } from '@/components/explore/book-card'
import type { Book } from '@/lib/types/explore'

interface AuthorScreenProps {
  name: string
}

export function AuthorScreen({ name }: AuthorScreenProps) {
  const { t, direction } = useLanguage()
  const router = useRouter()
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    booksApi
      .search({ q: name, page_size: 24 })
      .then((res) => {
        if (cancelled) return
        // GET /books/search returns PaginatedResponse whose items live under
        // `results`, not `items` (previously read `.items` → books never rendered).
        const results = res.data.results ?? []
        setBooks(
          results.map((b) => ({
            id: String(b.id),
            title: b.title,
            author: b.author,
            category: b.category_name ?? '',
            categoryColor: '',
            cover: b.cover_url || '/placeholder.svg',
            rating: b.rating ?? 0,
            year: b.pub_year ?? 0,
          })),
        )
      })
      .catch(() => {
        if (!cancelled) setError(t('author.load_error'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [name, t])

  return (
    <main dir={direction} className="mx-auto min-h-dvh w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">
      <button
        type="button"
        onClick={() => router.back()}
        className="mb-4 flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowRight className="size-4" />
        {t('common.back')}
      </button>

      <header className="mb-8">
        <h1 className="text-2xl font-bold text-foreground">{name}</h1>
        <p className="text-sm text-muted-foreground">{t('author.books_by')}</p>
      </header>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-3 text-center text-destructive">
          <AlertTriangle className="size-10" />
          <p>{error}</p>
        </div>
      ) : books.length === 0 ? (
        <div className="flex flex-col items-center gap-3 text-center text-muted-foreground">
          <BookOpen className="size-10" />
          <p>{t('author.no_books')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {books.map((book) => (
            <BookCard key={book.id} book={book} onOpen={(id) => router.push(`/book/${id}`)} />
          ))}
        </div>
      )}
    </main>
  )
}
