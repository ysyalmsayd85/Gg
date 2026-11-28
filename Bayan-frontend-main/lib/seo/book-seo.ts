import { isRtl } from '@/lib/i18n/rtl'

const APP_NAME: Record<'ar' | 'en', string> = {
  ar: 'مكتبة بيان',
  en: 'Bayan Library',
}

export type BookSeoLike = {
  title?: string
  author?: string
  description?: string
}

/**
 * FP-9.4: localized SEO copy for the book detail page. The old template was
 * hardcoded Arabic for every locale; this mirrors route-metadata.ts (Arabic
 * for RTL locales, English otherwise) so non-Arabic visitors get localized
 * search-result titles/descriptions too. The same title/description feed both
 * generateMetadata() and the JSON-LD Book schema.
 */
export function bookSeoBrand(lang: string): string {
  return isRtl(lang) ? APP_NAME.ar : APP_NAME.en
}

export function bookSeoTitle(book: BookSeoLike, lang: string): string {
  return book.title ? `${book.title} — ${bookSeoBrand(lang)}` : bookSeoBrand(lang)
}

export function bookSeoDescription(book: BookSeoLike, lang: string): string {
  if (book.description?.trim()) return book.description.slice(0, 160)
  const title = book.title
  if (isRtl(lang)) {
    return book.author ? `كتاب ${title} — تأليف ${book.author}` : `كتاب ${title}`
  }
  return book.author ? `Book "${title}" by ${book.author}` : `Book "${title}"`
}

/**
 * Build the schema.org Book JSON-LD for a book page. Never trust field values
 * — a hostile title/author/description must not break out of the script tag,
 * hence toJsonLd().
 */
export function buildBookJsonLd(
  book: BookSeoLike & {
    language?: string
    cover_url?: string
    isbn?: string
    pages?: number
    publisher?: string
  },
  lang: string,
  siteUrl: string,
  id: string,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: book.title,
    author: book.author ? { '@type': 'Person', name: book.author } : undefined,
    description: book.description?.slice(0, 500),
    ...(book.cover_url ? { image: book.cover_url } : {}),
    url: `${siteUrl}/book/${id}`,
    inLanguage: book.language || lang || 'ar',
    ...(book.isbn ? { isbn: book.isbn } : {}),
    ...(book.pages ? { numberOfPages: book.pages } : {}),
    ...(book.publisher ? { publisher: { '@type': 'Organization', name: book.publisher } } : {}),
  }
}