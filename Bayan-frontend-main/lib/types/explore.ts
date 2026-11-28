export type Book = {
  id: string
  title: string
  author: string
  category: string
  categoryColor: string
  cover: string
  rating: number
  year: number
  language?: string
  saved?: boolean
  license?: string
  provenance?: string
}

export type Category = {
  id: string
  name: string
  icon: string
  bookCount: number
  bg: string
  fg: string
  gradientFrom: string
  gradientTo: string
}

export type SearchSuggestion = {
  id: string
  label: string
  type: 'book' | 'author' | 'category'
}

export type CategoryNode = {
  id: string
  name: string
  count: number
  bg?: string
  fg?: string
  gradientFrom?: string
  gradientTo?: string
  children?: CategoryNode[]
}

export type LanguageOption = {
  id: string
  label: string
}

// T3.3: publisher/pages/readingLevel/fileSize are optional because the API
// (BookDetailOut) does not provide them — omit them instead of faking values.
export type BookDetail = Book & {
  publisher?: string
  pages?: number
  fileSize?: string
  readingLevel?: string
  reviewsCount: number
  synopsis: string
  description: string
  tags: string[]
  breadcrumbs: string[]
  similar: string[]
  related: string[]
}
