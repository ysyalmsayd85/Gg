import type { Metadata } from 'next'
import { cache } from 'react'
import { cookies, headers } from 'next/headers'
import { BookDetailContainer } from '@/components/explore/book-detail-container'
import { API_BASE_URL } from '@/lib/api/constants'
import type { BookOut } from '@/lib/types/api'
import { toJsonLd } from '@/lib/seo/json-ld'
import { SITE_URL } from '@/lib/site-url'
import {
  bookSeoTitle,
  bookSeoDescription,
  buildBookJsonLd,
} from '@/lib/seo/book-seo'

// BookOut plus a few optional fields the detail payload may carry for SEO
// (isbn/pages/publisher/language). Everything is treated as untrusted input.
type BookPayload = BookOut & {
  language?: string
  isbn?: string
  pages?: number
  publisher?: string
}

// React cache() dedupes the fetch across generateMetadata() and the page
// within the same request, so the book is retrieved exactly once per render.
const getBook = cache(async (id: string): Promise<BookPayload | null> => {
  try {
    const res = await fetch(`${API_BASE_URL}/books/${id}`, { next: { revalidate: 300 } })
    if (!res.ok) return null
    return (await res.json()) as BookPayload
  } catch {
    return null
  }
})

async function activeLanguage(): Promise<string> {
  const cookieStore = await cookies()
  return cookieStore.get('bayan_language')?.value || 'ar'
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const [book, lang] = await Promise.all([getBook(id), activeLanguage()])
  if (!book) return {}

  const description = bookSeoDescription(book, lang)
  return {
    title: bookSeoTitle(book, lang),
    description,
    openGraph: {
      title: book.title,
      description: book.description?.slice(0, 160),
      type: 'book',
      ...(book.cover_url ? { images: [{ url: book.cover_url }] } : {}),
      ...(book.author ? { authors: [book.author] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: book.title,
      description: book.description?.slice(0, 160),
      ...(book.cover_url ? { images: [book.cover_url] } : {}),
    },
  }
}

export default async function BookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [book, lang, nonce] = await Promise.all([
    getBook(id),
    activeLanguage(),
    headers().then((h) => h.get('x-nonce') || ''),
  ])
  const siteUrl = SITE_URL

  return (
    <>
      {book && (
        // FP-9.1 (P0): book fields are untrusted → toJsonLd() escapes <, >, &
        // so a title/author/description can never break out of the script tag.
        // H-3: nonce carries the per-request CSP nonce so the browser allows this inline script.
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: toJsonLd(buildBookJsonLd(book, lang, siteUrl, id)) }}
        />
      )}
      <BookDetailContainer bookId={id} ssrBook={book} />
    </>
  )
}