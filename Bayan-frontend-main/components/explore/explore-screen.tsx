'use client'

import { useState, useMemo, useEffect, useCallback, useRef, startTransition } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { AlertTriangle, Sparkles } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { useSearchStore } from '@/lib/stores/search-store'
import { useReducedData } from '@/lib/hooks/use-reduced-data'
import { useThemeColor } from '@/lib/hooks/use-theme-color'
import { libraryApi } from '@/lib/api/library'
import { staggerContainer, fadeUp, cardHover } from '@/lib/motion'
import { getCategoryColors } from '@/lib/data/category-colors'
import { SmartSearchBar } from './smart-search-bar'
import { CategoryGrid } from './category-grid'
import { TrendingCarousel } from './trending-carousel'
import { HeroSection } from './hero-section'
import { BookGridSkeleton } from '@/components/skeletons'
import type { ExploreFilterState } from '@/lib/utils/explore-url'
import type {
  Book,
  Category,
  CategoryNode,
  LanguageOption,
  SearchSuggestion,
} from '@/lib/types/explore'

// Filter drawer only opens on user action — keep it out of the initial bundle.
const AdvancedFilterDrawer = dynamic(
  () => import('./advanced-filter-drawer').then((m) => ({ default: m.AdvancedFilterDrawer })),
  { ssr: false },
)

type ExploreScreenProps = {
  userName?: string
  categories: Category[]
  trendingBooks: Book[]
  searchSuggestions: SearchSuggestion[]
  recentSearches: string[]
  categoryTree: CategoryNode[]
  languageOptions: LanguageOption[]
  yearBounds: { min: number; max: number }
  loading?: boolean
  error?: string | null
  initialFilters?: ExploreFilterState
  initialQuery?: string
  onFiltersApplied?: (filters: ExploreFilterState) => void
  onSearch?: (query: string) => void
  onCategoryClick?: (id: string) => void
  onOpenPreview?: (book: Book) => void
}

export function ExploreScreen({
  userName,
  categories,
  trendingBooks,
  searchSuggestions,
  recentSearches,
  categoryTree,
  languageOptions,
  yearBounds,
  loading = false,
  error,
  initialFilters,
  initialQuery,
  onFiltersApplied,
  onSearch,
  onCategoryClick,
  onOpenPreview,
}: ExploreScreenProps) {
  const { t } = useLanguage()
  const router = useRouter()
  const { filters, setFilters } = useSearchStore()
  const reducedData = useReducedData()
  const [query, setQuery] = useState(initialQuery ?? '')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [savedIds, setSavedIds] = useState<string[]>(
    trendingBooks.filter((b) => b.saved).map((b) => b.id),
  )
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null)

  // T3.3: hydrate the real saved state so the trending save buttons reflect
  // the server instead of always starting from "not saved". A user toggle
  // before hydration finishes wins — never clobber it with stale data.
  const saveTouchedRef = useRef(false)
  useEffect(() => {
    let cancelled = false
    libraryApi
      .getSavedBooks()
      .then((savedBooks) => {
        if (cancelled || saveTouchedRef.current) return
        const savedIdSet = new Set(savedBooks.map((b) => b.id))
        startTransition(() => {
          setSavedIds(trendingBooks.filter((b) => savedIdSet.has(b.id)).map((b) => b.id))
        })
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [trendingBooks])

  // T3.3: persist saves to the backend (optimistic with rollback) instead of
  // only flipping local state.
  const handleToggleSave = useCallback(async (id: string) => {
    saveTouchedRef.current = true
    const wasSaved = savedIds.includes(id)
    setSavedIds((prev) => (wasSaved ? prev.filter((x) => x !== id) : [...prev, id]))
    try {
      if (wasSaved) {
        await libraryApi.unsaveBook(id)
      } else {
        await libraryApi.saveBook(id)
      }
    } catch {
      setSavedIds((prev) => (wasSaved ? [...prev, id] : prev.filter((x) => x !== id)))
      toast.error(t('explore.save_error'))
    }
  }, [savedIds, t])

  const [selectedCategories, setSelectedCategories] = useState<string[]>(initialFilters?.categories ?? filters.categories)
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(initialFilters?.languages ?? filters.languages)
  const [yearRange, setYearRange] = useState<[number, number]>(initialFilters?.yearRange ?? filters.yearRange)

  useEffect(() => {
    if (initialFilters) {
      setFilters(initialFilters)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFilters])

  // Toggling a category is a direct-manipulation response to a click, so it must
  // be urgent. Inside startTransition React is free to defer the update, and
  // `handleApplyFilters` closes over `selectedCategories` — clicking a category
  // and then "عرض النتائج" before the transition flushed applied the previous
  // (empty) selection and dropped the filter, landing on /explore with no cats.
  const toggle = (setter: React.Dispatch<React.SetStateAction<string[]>>, id: string) =>
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const books = trendingBooks.map((b) => ({ ...b, saved: savedIds.includes(b.id) }))

  const handleApplyFilters = () => {
    const next: ExploreFilterState = {
      categories: selectedCategories,
      languages: selectedLanguages,
      yearRange,
    }
    setFilters(next)
    setFiltersOpen(false)
    if (onFiltersApplied) {
      onFiltersApplied(next)
    } else if (query.trim()) {
      onSearch?.(query)
    }
  }

  // "Mood ring" visual: emit subtle color from hovered/selected category
  const moodColor = useMemo(() => {
    const target = hoveredCategory
      ? categories.find((c) => c.id === hoveredCategory)
      : null
    return target ? getCategoryColors(target.name).gradientFrom : null
  }, [hoveredCategory, categories])

  useThemeColor(moodColor)

  return (
    <main className="relative min-h-screen bg-background">
      {/* Mood ring background */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 transition-all duration-700"
        style={{
          background: !reducedData && moodColor
            ? `radial-gradient(ellipse 60% 40% at 50% 0%, ${moodColor}18 0%, transparent 70%)`
            : 'none',
        }}
      />

      {/* Live region for dynamic content updates */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {loading
          ? t('explore.loading_categories')
          : error
            ? error
            : `${categories.length} ${t('explore.categories_available')}`}
      </div>

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-6 sm:px-6 sm:py-8">
        <motion.div
          initial="hidden"
          animate="show"
          variants={staggerContainer}
          className="flex flex-col gap-8"
        >
          <motion.div variants={fadeUp}>
            <HeroSection userName={userName} />
          </motion.div>

          {error && (
            <motion.div
              variants={fadeUp}
              className="flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
            >
              <AlertTriangle className="size-4 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}

          <motion.div
            variants={fadeUp}
            className="sticky top-3 z-30"
          >
            <SmartSearchBar
              value={query}
              onChange={setQuery}
              suggestions={searchSuggestions}
              recentSearches={recentSearches}
              onOpenFilters={() => setFiltersOpen(true)}
              onSearch={(q) => onSearch?.(q)}
            />
          </motion.div>

          <motion.button
            variants={fadeUp}
            type="button"
            onClick={() => router.push('/recommendations')}
            className="group flex items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 to-accent/10 px-4 py-3 text-start transition-colors hover:bg-primary/15"
            aria-label={t('recommendations.link')}
          >
            <span className="flex items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                <Sparkles className="size-4" />
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-bold text-foreground">{t('recommendations.link')}</span>
                <span className="text-xs text-muted-foreground">{t('recommendations.link_hint')}</span>
              </span>
            </span>
            <span aria-hidden className="text-foreground transition-transform duration-200 group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1">
              →
            </span>
          </motion.button>

          <motion.div
            variants={fadeUp}
            className="grid grid-cols-1 gap-6 lg:grid-cols-5"
          >
            <motion.section
              {...cardHover}
              className="flex flex-col gap-4 lg:col-span-3"
              onMouseEnter={() => setHoveredCategory(null)}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-xl font-bold text-foreground">
                  {t('explore.browse_by_category')}
                </h2>
                <span className="text-sm text-muted-foreground">
                  {t('explore.categories_count', { count: categories.length })}
                </span>
              </div>
              {loading ? (
                <BookGridSkeleton count={8} />
              ) : (
                <div onMouseLeave={() => setHoveredCategory(null)}>
                  <CategoryGrid
                    categories={categories}
                    onSelect={(id) => {
                      setHoveredCategory(id)
                      onCategoryClick?.(id)
                    }}
                    variant="bento"
                  />
                </div>
              )}
            </motion.section>

            <section className="lg:col-span-2">
              {loading ? (
                <div className="flex flex-col gap-3">
                  <span className="h-6 w-40 animate-pulse rounded bg-muted" />
                  <BookGridSkeleton count={3} />
                </div>
              ) : (
                <TrendingCarousel
                  title={t('explore.popular_books')}
                  books={books}
                  onToggleSave={handleToggleSave}
                  onOpenBook={(id) => onOpenPreview ? onOpenPreview(books.find(b => b.id === id) ?? books[0]) : router.push(`/book/${id}`)}
                />
              )}
            </section>
          </motion.div>
        </motion.div>
      </div>

      <AdvancedFilterDrawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        categoryTree={categoryTree}
        selectedCategories={selectedCategories}
        onToggleCategory={(id) => toggle(setSelectedCategories, id)}
        languageOptions={languageOptions}
        selectedLanguages={selectedLanguages}
        onToggleLanguage={(id) => toggle(setSelectedLanguages, id)}
        yearBounds={yearBounds}
        yearRange={yearRange}
        onYearRangeChange={setYearRange}
        onReset={() => {
          setSelectedCategories([])
          setSelectedLanguages(['ar'])
          setYearRange([yearBounds.min, yearBounds.max])
        }}
        onApply={handleApplyFilters}
      />

    </main>
  )
}
