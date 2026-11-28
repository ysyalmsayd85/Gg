export type Book = {
  id: string
  title: string
  author: string
  cover: string
  coverAccent?: string
  genre: string
  rating?: number
}

export type Author = {
  id: string
  name: string
  initials: string
  color: string
  bookCount: number
  era?: string
}

export type Genre = {
  id: string
  name: string
  description: string
  from: string
  to: string
  count: number
}

export type BookRow = {
  id: string
  title: string
  books: Book[]
}

export type PersonalizedRow = {
  id: string
  basedOn: string
  books: Book[]
}

export type SeasonalContent = {
  id: string
  eyebrow: string
  title: string
  description: string
  from: string
  to: string
  books: Book[]
}
