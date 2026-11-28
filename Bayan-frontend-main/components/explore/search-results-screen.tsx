'use client'

import { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { AlertTriangle, ArrowDownUp, ArrowRight, Loader2, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { useSearch } from '@/lib/hooks/use-search'
import { useInfiniteScroll } from '@/lib/hooks/use-infinite-scroll'
import { useLibraryStore } from '@/lib/stores/library-store'
import { bookOutToBook } from '@/lib/utils/book-mappers'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { BookCard } from './book-card'
import { BookGridSkeleton } from '@/components/skeletons'
import {
  EXPLORE_DEFAULT_YEAR_MIN,
  EXPLORE_SORT_OPTIONS,
  type ExploreFilterState,
} from '@/lib/utils/explore-url'
import type { CategoryNode, LanguageOption } from '@/lib/types/explore'

// The drawer is a heavy bottom sheet — keep it out of the initial bundle.
const AdvancedFilterDrawer = dynamic(
  () => import('./advanced-filter-drawer').then((m) => ({ default: m.AdvancedFilterDrawer })),
  { ssr: false },
)

type SearchResultsScreenProps = {
  query: string
  sort: string
  filters: ExploreFilterState
  categoryTree: CategoryNode[]
  languageOptions: LanguageOption[]
  onBack: () => void
  onSortChange: (sort: string) => void
  onFiltersApplied: (filters: ExploreFilterState) => void
  onOpenBook: (id: string) => void
}

function findNode(tree: CategoryNode[], id: string): CategoryNode | null {
  for (const node of tree) {
    if (node.id === id) return node
    if (node.children) {
      const found = findNode(node.children, id)
      if (found) return found
    }
  }
  return null
}

export function SearchResultsScreen({
  query,
  sort,
  filters,
  categoryTree,
  languageOptions,
  onBack,
  onSortChange,
  onFiltersApplied,
  onOpenBook,
}: SearchResultsScreenProps) {
  const { t } = useLanguage()
  const {
    results,
    totalResults,
    isLoading,
    hasNext,
    error,
    loadMore,
    retrySearch,
  } = useSearch()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [selectedCategories, setSelectedCategories] = useState(filters.categories)
  const [selectedLanguages, setSelectedLanguages] = useState(filters.languages)
  const [yearRange, setYearRange] = useState(filters.yearRange)

  useEffect(() => {
    setSelectedCategories(filters.categories)
    setSelectedLanguages(filters.languages)
    setYearRange(filters.yearRange)
  }, [filters])

  const savedBooks = useLibraryStore((s) => s.books)
  const savedIds = useMemo(
    () => new Set(savedBooks.map((b) => String(b.id))),
    [savedBooks],
  )

  // M-30: derive `saved` from the library store so already-saved books show
  // an active bookmark, and re-map when the user toggles a save.
  const books = useMemo(
    () => results.map((b) => bookOutToBook(b, savedIds.has(String(b.id)))),
    [results, savedIds],
  )

  const currentYear = new Date().getFullYear()

  const sortLabels: Record<string, string> = useMemo(
    () => ({
      relevance: t('explore.sort_relevance'),
      title: t('explore.sort_title'),
      year: t('explore.sort_year'),
      rating: t('explore.sort_rating'),
    }),
    [t],
  )

  const chips = useMemo(() => {
    const list: Array<{ key: string; label: string; onRemove: () => void }> = []
    for (const id of filters.categories) {
      const node = findNode(categoryTree, id)
      list.push({
        key: `cat-${id}`,
        label: node?.name ?? id,
        onRemove: () =>
          onFiltersApplied({
            ...filters,
            categories: filters.categories.filter((c) => c !== id),
          }),
      })
    }
    const showLanguages =
      filters.languages.length > 0 &&
      !(filters.languages.length === 1 && filters.languages[0] === 'ar')
    if (showLanguages) {
      for (const id of filters.languages) {
        const option = languageOptions.find((l) => l.id === id)
        list.push({
          key: `lang-${id}`,
          label: option?.label ?? id,
          onRemove: () => {
            const remaining = filters.languages.filter((l) => l !== id)
            onFiltersApplied({
              ...filters,
              languages: remaining.length > 0 ? remaining : ['ar'],
            })
          },
        })
      }
    }
    if (
      filters.yearRange[0] > EXPLORE_DEFAULT_YEAR_MIN ||
      filters.yearRange[1] < currentYear
    ) {
      list.push({
        key: 'years',
        label: `${filters.yearRange[0]}–${filters.yearRange[1]}`,
        onRemove: () =>
          onFiltersApplied({
            ...filters,
            yearRange: [EXPLORE_DEFAULT_YEAR_MIN, currentYear],
          }),
      })
    }
    return list
  }, [filters, categoryTree, languageOptions, currentYear, onFiltersApplied])

  const sentinelRef = useInfiniteScroll(loadMore, {
    enabled: hasNext && !isLoading,
  })

  const showInitialSkeleton = isLoading && results.length === 0
  const showFatalError = !!error && results.length === 0 && !showInitialSkeleton
  const showEmpty = !showInitialSkeleton && !error && results.length === 0

  return (
    <main className="relative min-h-dvh bg-background">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('explore.back_to_browse')}
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          {t('explore.back_to_browse')}
        </button>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="min-w-0 truncate font-heading text-2xl font-extrabold text-foreground">
            {t('explore.results_for', { query })}
          </h1>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t('explore.advanced_filters')}
              className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground transition-transform hover:scale-105 active:scale-95"
            >
              <SlidersHorizontal className="size-4" />
            </button>
            <div className="relative">
              <ArrowDownUp
                className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <select
                value={sort}
                onChange={(e) => onSortChange(e.target.value)}
                aria-label={t('explore.sort_label')}
                className="glass-surface appearance-none rounded-full py-2 pe-9 ps-4 text-sm font-medium text-card-foreground glass-text-strong outline-none focus:ring-2 focus:ring-ring"
              >
                {EXPLORE_SORT_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {sortLabels[option]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <p
          aria-live="polite"
          className="mt-2 text-sm text-muted-foreground glass-text"
        >
          {showInitialSkeleton
            ? t('common.loading')
            : t('explore.results_count', { count: totalResults })}
        </p>

        {chips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <span
                key={chip.key}
                className="glass-surface inline-flex items-center gap-1.5 rounded-full py-1 pe-1.5 ps-3 text-xs font-medium text-card-foreground glass-text-strong"
              >
                {chip.label}
                <button
                  type="button"
                  onClick={chip.onRemove}
                  aria-label={t('explore.remove_filter', { filter: chip.label })}
                  className="grid size-5 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="mt-6">
          {showInitialSkeleton ? (
            <BookGridSkeleton count={10} />
          ) : showFatalError ? (
            <ErrorState
              description={t('errors.generic')}
              retryLabel={t('common.retry')}
              onRetry={retrySearch}
            />
          ) : showEmpty ? (
            <EmptyState
              variant="no-results"
              title={t('explore.no_results_for', { query })}
              description={t('explore.no_results_hint')}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {books.map((book) => (
                  <BookCard key={book.id} book={book} onOpen={onOpenBook} />
                ))}
              </div>

              <div className="mt-8 flex flex-col items-center gap-3 pb-10">
                {error && results.length > 0 && (
                  <div
                    role="alert"
                    className="flex w-full max-w-md items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
                  >
                    <span className="flex items-center gap-2">
                      <AlertTriangle className="size-4 shrink-0" />
                      {t('errors.generic')}
                    </span>
                    <button
                      type="button"
                      onClick={retrySearch}
                      className="inline-flex shrink-0 items-center gap-1 font-semibold underline-offset-4 hover:underline"
                    >
                      <RotateCcw className="size-3.5" />
                      {t('common.retry')}
                    </button>
                  </div>
                )}
                {isLoading && results.length > 0 ? (
                  <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label={t('common.loading')} />
                ) : hasNext ? (
                  <Button variant="outline" onClick={loadMore}>
                    {t('explore.load_more')}
                  </Button>
                ) : null}
                <div ref={sentinelRef} aria-hidden="true" className="h-px w-full" />
              </div>
            </>
          )}
        </div>
      </div>

      <AdvancedFilterDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        categoryTree={categoryTree}
        selectedCategories={selectedCategories}
        onToggleCategory={(id) =>
          setSelectedCategories((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
          )
        }
        languageOptions={languageOptions}
        selectedLanguages={selectedLanguages}
        onToggleLanguage={(id) =>
          setSelectedLanguages((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
          )
        }
        yearBounds={{ min: EXPLORE_DEFAULT_YEAR_MIN, max: currentYear }}
        yearRange={yearRange}
        onYearRangeChange={setYearRange}
        onReset={() => {
          setSelectedCategories([])
          setSelectedLanguages(['ar'])
          setYearRange([EXPLORE_DEFAULT_YEAR_MIN, currentYear])
        }}
        onApply={() => {
          onFiltersApplied({
            categories: selectedCategories,
            languages: selectedLanguages,
            yearRange,
          })
          setDrawerOpen(false)
        }}
      />
    </main>
  )
}
