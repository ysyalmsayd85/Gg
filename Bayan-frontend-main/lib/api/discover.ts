import apiClient from './client'

interface ApiBookBrief {
  id: number
  title: string
  author: string
  category: string
  views: number
  downloads: number
  rating: number | null
  cover_color: { from_?: string; from?: string; to: string }
}

interface ApiGenre {
  id: number
  name: string
  count: number
  cover_color: { from_?: string; from?: string; to: string }
}

interface ApiAuthor {
  name: string
  book_count: number
}

interface ApiSeasonalSection {
  id: number
  title: string
  books: ApiBookBrief[]
}

interface ApiDiscoverResponse {
  trending: ApiBookBrief[]
  new_arrivals: ApiBookBrief[]
  personalized: ApiBookBrief[]
  genres: ApiGenre[]
  authors: ApiAuthor[]
  seasonal: ApiSeasonalSection[]
}

export interface DiscoverResponse {
  trending: {
    id: string
    title: string
    author: string
    genre: string
    cover: string
    coverAccent?: string
    rating?: number
  }[]
  new_arrivals: {
    id: string
    title: string
    author: string
    genre: string
    cover: string
    coverAccent?: string
    rating?: number
  }[]
  personalized: {
    based_on: string
    books: {
      id: string
      title: string
      author: string
      genre: string
      cover: string
      coverAccent?: string
      rating?: number
    }[]
  }
  genres: {
    id: string
    name: string
    description: string
    from: string
    to: string
    count: number
  }[]
  authors: {
    id: string
    name: string
    initials: string
    color: string
    book_count: number
    era?: string
  }[]
  seasonal: {
    id: string
    eyebrow: string
    title: string
    description: string
    from: string
    to: string
    books: {
      id: string
      title: string
      author: string
      genre: string
      cover: string
      coverAccent?: string
      rating?: number
    }[]
  }
}

const FIXED_COLORS = [
  { from: '#667eea', to: '#764ba2' },
  { from: '#f093fb', to: '#f5576c' },
  { from: '#4facfe', to: '#00f2fe' },
  { from: '#43e97b', to: '#38f9d7' },
  { from: '#fa709a', to: '#fee140' },
  { from: '#a18cd1', to: '#fbc2eb' },
  { from: '#fccb90', to: '#d57eeb' },
  { from: '#e0c3fc', to: '#8ec5fc' },
  { from: '#f5576c', to: '#ff6f00' },
]

function mapApiBook(b: ApiBookBrief) {
  return {
    id: String(b.id),
    title: b.title,
    author: b.author,
    genre: b.category,
    cover: '/placeholder.svg',
    coverAccent: b.cover_color?.to,
    rating: b.rating ?? undefined,
  }
}

export const discoverApi = {
  async getAll(): Promise<DiscoverResponse> {
    const response = await apiClient.get<ApiDiscoverResponse>('/discover')
    const data = response.data

    const trending = (data.trending ?? []).map(mapApiBook)
    const newArrivals = (data.new_arrivals ?? []).map(mapApiBook)
    const personalizedBooks = (data.personalized ?? []).map(mapApiBook)
    const genres = (data.genres ?? []).map((g, i) => {
      const c = g.cover_color || FIXED_COLORS[i % FIXED_COLORS.length]
      return {
        id: String(g.id),
        name: g.name,
        description: '',
        from: (c.from_ ?? c.from) || FIXED_COLORS[i % FIXED_COLORS.length].from,
        to: c.to,
        count: g.count,
      }
    })
    const authors = (data.authors ?? []).map((a, i) => ({
      id: String(i + 1),
      name: a.name,
      initials: a.name.charAt(0),
      color: FIXED_COLORS[i % FIXED_COLORS.length].from,
      book_count: a.book_count,
      era: undefined as string | undefined,
    }))

    const firstSeasonal = data.seasonal?.[0]
    const seasonal = firstSeasonal
      ? {
          id: String(firstSeasonal.id),
          eyebrow: '',
          title: firstSeasonal.title,
          description: '',
          from: '',
          to: '',
          books: (firstSeasonal.books ?? []).map(mapApiBook),
        }
      : { id: '', eyebrow: '', title: '', description: '', from: '', to: '', books: [] }

    return {
      trending,
      new_arrivals: newArrivals,
      personalized: {
        based_on: personalizedBooks.length > 0 ? personalizedBooks[0].genre : '',
        books: personalizedBooks,
      },
      genres,
      authors,
      seasonal,
    }
  },
}
