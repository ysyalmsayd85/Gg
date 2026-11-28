export interface LibraryBook {
  id: string
  title: string
  author: string
  cover: string
  category?: string
  rating?: number
  pages?: number
  progress?: number
  addedAt?: string
  downloaded?: boolean
  /** Offline content metadata (BP-2 `downloaded` field on saved/recent lists). */
  size?: string
  format?: string
  updatedAt?: string
  license_type?: string
  license_url?: string
}

export interface Collection {
  id: string
  name: string
  description?: string
  covers: string[]
  bookCount: number
  books?: LibraryBook[]
}

export type LibraryTabId = "saved" | "downloaded" | "recent"
export type LibraryView = "grid" | "list"
export type LibrarySort = "recent" | "title" | "author" | "rating"

export interface LibraryTab {
  id: LibraryTabId
  /** Resolved from the locale at render time; never stored on the tab. */
  label?: string
}
