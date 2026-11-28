'use client'

import { create } from 'zustand'
import { discoverApi } from '@/lib/api/discover'
import type { Book, BookRow, PersonalizedRow, SeasonalContent, Genre, Author } from '@/lib/types/discover'
import { loadDev } from '@/lib/utils/load-dev'
const discoverFixtures = loadDev<typeof import('@/lib/dev-fixtures/discover')>('discover')

interface DiscoverState {
  trendingRow: BookRow
  newArrivalsRow: BookRow
  personalizedRow: PersonalizedRow
  genres: Genre[]
  authors: Author[]
  seasonalSection: SeasonalContent
  loading: boolean
  error: string | null
  fetchAll: () => Promise<void>
}

const mapFixtureBook = (b: { id: string; title: string; author: string; genre: string; cover: string; coverAccent?: string; rating?: number }): Book => ({
  id: b.id,
  title: b.title,
  author: b.author,
  genre: b.genre,
  cover: b.cover,
  coverAccent: b.coverAccent,
  rating: b.rating,
})

const emptyBookRow: BookRow = { id: '', title: '', books: [] }
const emptyPersonalizedRow: PersonalizedRow = { id: '', basedOn: '', books: [] }
const emptySeasonal: SeasonalContent = { id: '', eyebrow: '', title: '', description: '', from: '', to: '', books: [] }

function getFixtures() {
  if (!discoverFixtures) return null
  return {
    trendingRow: { id: 'trending' as const, title: 'الكتب الشائعة', books: discoverFixtures.trendingBooks.map(mapFixtureBook) },
    newArrivalsRow: { id: 'new' as const, title: 'أحدث الإضافات', books: discoverFixtures.newBooks.map(mapFixtureBook) },
    personalizedRow: { id: 'personal' as const, basedOn: discoverFixtures.personalizedRow.basedOn, books: discoverFixtures.personalizedRow.books.map(mapFixtureBook) },
    genres: discoverFixtures.genres.map((g: Genre) => ({ id: g.id, name: g.name, description: g.description, from: g.from, to: g.to, count: g.count })),
    authors: discoverFixtures.authors.map((a: Author) => ({ id: a.id, name: a.name, initials: a.initials, color: a.color, bookCount: a.bookCount, era: a.era })),
    seasonalSection: (() => { const s = discoverFixtures.seasonalSection; return { id: s.id, eyebrow: s.eyebrow, title: s.title, description: s.description, from: s.from, to: s.to, books: s.books.map(mapFixtureBook) } })(),
  }
}

export const useDiscoverStore = create<DiscoverState>((set) => {
  const fixtures = getFixtures()
  return {
    trendingRow: fixtures?.trendingRow ?? emptyBookRow,
    newArrivalsRow: fixtures?.newArrivalsRow ?? emptyBookRow,
    personalizedRow: fixtures?.personalizedRow ?? emptyPersonalizedRow,
    genres: fixtures?.genres ?? [],
    authors: fixtures?.authors ?? [],
    seasonalSection: fixtures?.seasonalSection ?? emptySeasonal,
    loading: false,
    error: null,

    fetchAll: async () => {
      set({ loading: true, error: null })
      try {
        const data = await discoverApi.getAll()

        const mapBook = (b: {
          id: string
          title: string
          author: string
          genre: string
          cover: string
          coverAccent?: string
          rating?: number
        }): Book => ({
          id: b.id,
          title: b.title,
          author: b.author,
          genre: b.genre,
          cover: b.cover,
          coverAccent: b.coverAccent,
          rating: b.rating,
        })

        const trendingRow: BookRow = {
          id: 'trending',
          title: 'الكتب الشائعة',
          books: (data.trending ?? []).map(mapBook),
        }

        const newArrivalsRow: BookRow = {
          id: 'new',
          title: 'أحدث الإضافات',
          books: (data.new_arrivals ?? []).map(mapBook),
        }

        const personalizedRow: PersonalizedRow = {
          id: 'personal',
          basedOn: data.personalized?.based_on ?? '',
          books: (data.personalized?.books ?? []).map(mapBook),
        }

        const genres: Genre[] = (data.genres ?? []).map((g) => ({
          id: g.id,
          name: g.name,
          description: g.description,
          from: (g as { from_?: string }).from_ ?? g.from,
          to: g.to,
          count: g.count,
        }))

        const authors: Author[] = (data.authors ?? []).map((a) => ({
          id: a.id,
          name: a.name,
          initials: a.initials,
          color: a.color,
          bookCount: a.book_count,
          era: a.era,
        }))

        const seasonalSection = data.seasonal
          ? {
              id: data.seasonal.id,
              eyebrow: data.seasonal.eyebrow,
              title: data.seasonal.title,
              description: data.seasonal.description,
              from: data.seasonal.from,
              to: data.seasonal.to,
              books: data.seasonal.books.map(mapBook),
            }
          : emptySeasonal

        set({
          trendingRow,
          newArrivalsRow,
          personalizedRow,
          genres,
          authors,
          seasonalSection,
          loading: false,
        })
      } catch (e) {
        // T8.3: degrade gracefully — in dev (or when fixtures are present) fall
        // back to local fixtures so discovery still renders instead of an error.
        if (discoverFixtures) {
          set({
            trendingRow: discoverFixtures.trendingRow,
            newArrivalsRow: discoverFixtures.newArrivalsRow,
            personalizedRow: discoverFixtures.personalizedRow,
            genres: discoverFixtures.genres ?? [],
            authors: discoverFixtures.authors ?? [],
            seasonalSection: discoverFixtures.seasonalSection ?? emptySeasonal,
            loading: false,
            error: null,
          })
        } else {
          set({ loading: false, error: e instanceof Error ? e.message : 'discover.load_error' })
        }
      }
    },
  }
})
