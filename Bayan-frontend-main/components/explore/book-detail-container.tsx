'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle } from 'lucide-react'
import { useBookDetail } from '@/lib/hooks/use-book-detail'
import { useBookReviews } from '@/lib/hooks/use-book-reviews'
import { computeDistribution } from '@/lib/stores/review-store'
import { useAuthStore } from '@/lib/stores/auth-store'
import { libraryApi } from '@/lib/api/library'
import * as db from '@/lib/db/indexed-db'
import { BookDetailScreen } from './book-detail-screen'
import { BookDetailSkeleton } from './book-detail-skeleton'
import { ReviewForm } from '@/components/reviews/review-form'
import { ReviewList } from '@/components/reviews/review-list'
import { AddToCollectionModal } from '@/components/library/add-to-collection-modal'
import type { BookOut } from '@/lib/types/api'
import { getCategoryColors } from '@/lib/data/category-colors'

function ssrBookToDetail(book: BookOut) {
  const colors = getCategoryColors(book.category_name || '')
  return {
    id: String(book.id),
    title: book.title,
    author: book.author,
    category: book.category_name || '',
    categoryColor: colors.fg,
    cover: book.cover_url || '/placeholder.svg',
    rating: 0,
    year: book.pub_year,
    saved: false,
    license: book.license,
    provenance: book.provenance,
    fileSize: book.file_size_mb > 0 ? `${book.file_size_mb} MB` : undefined,
    reviewsCount: 0,
    synopsis: book.description?.slice(0, 200) || '',
    description: book.description || '',
    tags: book.tags || [],
    breadcrumbs: book.category_name ? [book.category_name] : [],
    similar: [],
    related: [],
  }
}

export function BookDetailContainer({ bookId, ssrBook }: { bookId: string; ssrBook?: BookOut | null }) {
  const router = useRouter()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const [collectionModalOpen, setCollectionModalOpen] = useState(false)
  const {
    book,
    similarBooks,
    loading,
    saved,
    error,
    downloaded,
    downloadState,
    downloadMessage,
    handleDownload,
    cancelDownload,
    toggleSave,
    handleShare,
    refreshRating,
  } = useBookDetail(bookId, ssrBook ? ssrBookToDetail(ssrBook) : undefined)
  const bookReviews = useBookReviews(bookId)

  useEffect(() => {
    if (!loading && book) {
      libraryApi.addRecentlyViewed(bookId).catch(() => {})
      db.addRecentBook({
        id: bookId,
        title: book.title,
        author: book.author,
        cover: book.cover,
        category: book.category,
        addedAt: new Date().toISOString(),
      }).catch(() => {})
    }
  }, [loading, book, bookId])

  if (error) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-5xl items-center justify-center px-4">
        <div className="flex flex-col items-center gap-4 text-center">
          <AlertTriangle className="h-12 w-12 text-destructive" />
          <p className="max-w-sm text-balance leading-relaxed text-muted-foreground">{error}</p>
        </div>
      </main>
    )
  }

  if (loading || !book) return <BookDetailSkeleton />

  const handleSubmitReview = async (data: { rating: number; text: string; book_id: string }) => {
    if (!isAuthenticated) {
      // Unauthenticated users are sent to sign-in and returned here after.
      router.push(`/auth?redirect=/book/${bookId}`)
      return
    }
    await bookReviews.submit(data)
    await refreshRating()
  }

  return (
    <>
    <BookDetailScreen
      book={book}
      similarBooks={similarBooks}
      saved={saved}
      onBack={() => router.push('/explore')}
      onDownload={handleDownload}
      isDownloading={downloadState === 'fetching' || downloadState === 'saving'}
      downloaded={downloaded || downloadState === 'done'}
      downloadMessage={downloadMessage}
      onCancelDownload={cancelDownload}
      onToggleSave={toggleSave}
      onShare={handleShare}
      onRequestSimilar={(id) => router.push(`/requests?bookId=${id}`)}
      onAddToCollection={() => setCollectionModalOpen(true)}
      onToggleSaveBook={() => {}}
      onOpenBook={(id) => router.push(`/book/${id}`)}
      onRead={(id) => router.push(`/reader?bookId=${id}`)}
    />
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <ReviewForm
        bookId={bookId}
        onSubmit={handleSubmitReview}
      />
      <div className="mt-8">
        <ReviewList
          reviews={bookReviews.reviews}
          distribution={computeDistribution(bookReviews.reviews)}
          onHelpful={bookReviews.helpful}
        />
      </div>
    </div>
    <AddToCollectionModal
      open={collectionModalOpen}
      book={
        book
          ? { id: book.id, title: book.title, author: book.author, cover: book.cover }
          : null
      }
      onClose={() => setCollectionModalOpen(false)}
    />
    </>
  )
}
