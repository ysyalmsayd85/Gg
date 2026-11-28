'use client'

import { Suspense } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { useBooks } from '@/lib/hooks/use-books'
import { useCategories } from '@/lib/hooks/use-categories'
import { useSearch } from '@/lib/hooks/use-search'
import { useSearchStore } from '@/lib/stores/search-store'
import { useAuthStore } from '@/lib/stores/auth-store'
import { booksApi } from '@/lib/api/books'
import { libraryApi } from '@/lib/api/library'
import { useLanguage } from '@/lib/hooks/use-language'
import {
  buildExploreSearchQuery,
  parseExploreFilters,
  parseExploreSort,
  EXPLORE_DEFAULT_YEAR_MIN,
  type ExploreFilterState,
} from '@/lib/utils/explore-url'
import { deriveSuggestionsFromBooks } from '@/lib/utils/search-suggestions'
import { ExploreScreen } from '@/components/explore/explore-screen'
import { SearchResultsScreen } from '@/components/explore/search-results-screen'
import { CategoryResults } from '@/components/explore/category-results'
import { CategoryBrowseView } from '@/components/explore/category-browse-view'
import { BookPreviewSheet } from '@/components/explore/book-preview-sheet'
import { AddToCollectionModal } from '@/components/library/add-to-collection-modal'
import { ErrorState } from '@/components/ui/error-state'
import { loadDev } from '@/lib/utils/load-dev'
import type { CategoryNode, BookDetail, Book } from '@/lib/types/explore'

const exploreFixtures = loadDev<typeof import('@/lib/dev-fixtures/explore-data')>('explore-data')

function Spinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  )
}

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <ExploreContent />
    </Suspense>
  )
}

function defaultExploreFilters(): ExploreFilterState {
  return {
    categories: [],
    languages: ['ar'],
    yearRange: [EXPLORE_DEFAULT_YEAR_MIN, new Date().getFullYear()],
  }
}

function ExploreContent() {
  const router = useRouter()
  const { t } = useLanguage()
  const searchParams = useSearchParams()
  const categoryParam = searchParams.get('category')
  const queryParam = searchParams.get('q')?.trim() ?? ''
  const sortParam = parseExploreSort(searchParams)
  const catsParam = searchParams.get('cats')
  const langsParam = searchParams.get('langs')
  const yminParam = searchParams.get('ymin')
  const ymaxParam = searchParams.get('ymax')
  const { categories, trendingBooks, categoriesLoading, booksLoading, error } = useBooks()
  const { categoryTree, languageOptions, yearBounds } = useCategories()
  const { submitSearch, clearSearch, addRecentSearch, recentSearches } = useSearch()
  const { isAuthenticated, isInitialized } = useAuthStore()
  const [previewBook, setPreviewBook] = useState<BookDetail | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewSaved, setPreviewSaved] = useState(false)
  const [collectionModalOpen, setCollectionModalOpen] = useState(false)

  const initialFilters = useMemo(() => {
    const params = new URLSearchParams()
    if (catsParam) params.set('cats', catsParam)
    if (langsParam) params.set('langs', langsParam)
    if (yminParam) params.set('ymin', yminParam)
    if (ymaxParam) params.set('ymax', ymaxParam)
    return parseExploreFilters(params)
  }, [catsParam, langsParam, yminParam, ymaxParam])

  const activeFilters: ExploreFilterState = initialFilters ?? defaultExploreFilters()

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

  const rootCategoryIds = useMemo(
    () => new Set(categoryTree.map((c) => c.id)),
    [categoryTree],
  )

  const rootCategories = useMemo(
    () => categories.filter((c) => rootCategoryIds.has(c.id)),
    [categories, rootCategoryIds],
  )

  const categoryNode = useMemo(
    () => (categoryParam ? findNode(categoryTree, categoryParam) : null),
    [categoryParam, categoryTree],
  )

  const categoryName = useMemo(() => {
    if (!categoryParam) return ''
    return categoryNode?.name ?? ''
  }, [categoryParam, categoryNode])

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace('/auth')
    }
  }, [isInitialized, isAuthenticated, router])

  useEffect(() => {
    if (initialFilters) {
      useSearchStore.getState().setFilters(initialFilters)
    } else {
      useSearchStore.getState().resetFilters()
    }
  }, [initialFilters])

  useEffect(() => {
    useSearchStore.getState().setSort(sortParam)
  }, [sortParam])

  useEffect(() => {
    if (queryParam) {
      submitSearch(queryParam)
    } else {
      clearSearch()
    }
  }, [queryParam, initialFilters, sortParam, submitSearch, clearSearch])

  // GET /books/search is tenant- and session-scoped: anonymously it answers 200
  // with an empty page, and the results screen then shows a hard "لا توجد نتائج"
  // for a query that does match. This effect runs on mount, which is usually
  // before AuthInit has resolved the access token, so that first search goes out
  // unauthenticated and is never retried. Re-run once the session is known to
  // be authenticated — same fix as use-books.ts / use-discover.ts.
  //
  // Skip the retry when the session was *already* authenticated at mount: the
  // search above then went out with a valid token, and re-running it would
  // double every search request for signed-in users.
  const authWasResolvedAtMount = useRef(isAuthenticated)
  useEffect(() => {
    if (isAuthenticated && queryParam && !authWasResolvedAtMount.current) {
      submitSearch(queryParam)
    }
  }, [isAuthenticated, queryParam, submitSearch])

  const handleSearch = (query: string) => {
    if (!query.trim()) return
    addRecentSearch(query)
    router.push(`/explore${buildExploreSearchQuery(query, activeFilters, sortParam)}`)
  }

  const handleBackToLanding = () => {
    router.push(`/explore${buildExploreSearchQuery(null, activeFilters)}`)
  }

  const handleSortChange = (sort: string) => {
    router.push(`/explore${buildExploreSearchQuery(queryParam, activeFilters, sort)}`)
  }

  const handleFiltersApplied = (filters: ExploreFilterState) => {
    router.push(`/explore${buildExploreSearchQuery(queryParam, filters, sortParam)}`)
  }

  const handleCategoryClick = (id: string) => {
    router.push(`/explore?category=${encodeURIComponent(id)}`)
  }

  const handleOpenBook = (id: string) => {
    router.push(`/book/${id}`)
  }

  const handleOpenPreview = (book: Book) => {
    // T3.3: no fabricated metadata — publisher/pages/readingLevel are omitted
    // because the API does not provide them.
    const base: BookDetail = {
      ...book,
      reviewsCount: 0,
      synopsis: '',
      description: '',
      tags: [],
      breadcrumbs: [],
      similar: [],
      related: [],
    }
    setPreviewBook(base)
    setPreviewSaved(false)
    setPreviewOpen(true)
    setPreviewLoading(true)
    libraryApi
      .getSavedBooks()
      .then((savedBooks) => {
        setPreviewSaved(savedBooks.some((b) => b.id === book.id))
      })
      .catch(() => {})
    booksApi
      .getById(Number(book.id))
      .then((response) => {
        const detail = response.data
        setPreviewBook((prev) =>
          prev && prev.id === book.id
            ? {
                ...prev,
                category: detail.category_name || prev.category,
                cover: detail.cover_url || prev.cover,
                rating: detail.rating ?? prev.rating,
                synopsis: detail.description || prev.synopsis,
                description: detail.description || prev.description,
                tags: detail.tags.length > 0 ? detail.tags : prev.tags,
                fileSize: detail.file_size_mb > 0 ? `${detail.file_size_mb} MB` : prev.fileSize,
              }
            : prev,
        )
      })
      .catch(() => {})
      .finally(() => setPreviewLoading(false))
  }

  const handleTogglePreviewSave = async (id: string) => {
    const wasSaved = previewSaved
    setPreviewSaved(!wasSaved)
    try {
      if (wasSaved) {
        await libraryApi.unsaveBook(id)
      } else {
        await libraryApi.saveBook(id)
      }
    } catch {
      setPreviewSaved(wasSaved)
      toast.error(t('explore.save_error'))
    }
  }

  if (!isInitialized || !isAuthenticated) {
    return <Spinner />
  }

  if (categoryParam) {
    if (categoryNode && categoryNode.children && categoryNode.children.length > 0) {
      return <CategoryBrowseView node={categoryNode} />
    }
    return <CategoryResults categoryId={categoryParam} categoryName={categoryName} />
  }

  if (queryParam) {
    return (
      <SearchResultsScreen
        query={queryParam}
        sort={sortParam}
        filters={activeFilters}
        categoryTree={categoryTree}
        languageOptions={languageOptions}
        onBack={handleBackToLanding}
        onSortChange={handleSortChange}
        onFiltersApplied={handleFiltersApplied}
        onOpenBook={handleOpenBook}
      />
    )
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <ErrorState message={t(error)} onRetry={() => window.location.reload()} />
      </div>
    )
  }

  return (
    <>
    <ExploreScreen
      categories={rootCategories.length > 0 ? rootCategories : (exploreFixtures?.categories ?? [])}
      trendingBooks={trendingBooks.length > 0 ? trendingBooks : (exploreFixtures?.trendingBooks ?? [])}
      searchSuggestions={
        trendingBooks.length > 0
          ? deriveSuggestionsFromBooks(trendingBooks)
          : (exploreFixtures?.searchSuggestions ?? [])
      }
      recentSearches={recentSearches.length > 0 ? recentSearches : (exploreFixtures?.recentSearches ?? [])}
      categoryTree={categoryTree.length > 0 ? categoryTree : (exploreFixtures?.categoryTree ?? [])}
      languageOptions={languageOptions.length > 0 ? languageOptions : (exploreFixtures?.languageOptions ?? [])}
      yearBounds={yearBounds.min > 0 ? yearBounds : (exploreFixtures?.yearBounds ?? { min: 0, max: 0 })}
      loading={categoriesLoading || booksLoading}
      error={error ? t(error) : null}
      initialFilters={initialFilters ?? undefined}
      initialQuery={queryParam || undefined}
      onFiltersApplied={handleFiltersApplied}
      onSearch={handleSearch}
      onCategoryClick={handleCategoryClick}
      onOpenPreview={handleOpenPreview}
    />
    <BookPreviewSheet
      book={previewBook}
      open={previewOpen}
      loading={previewLoading}
      onClose={() => setPreviewOpen(false)}
      onDownload={(id) => router.push(`/book/${id}`)}
      onToggleSave={handleTogglePreviewSave}
      saved={previewSaved}
      onAddToCollection={() => setCollectionModalOpen(true)}
      onOpenDetail={(id) => router.push(`/book/${id}`)}
    />
    <AddToCollectionModal
      open={collectionModalOpen}
      book={
        previewBook
          ? {
              id: previewBook.id,
              title: previewBook.title,
              author: previewBook.author,
              cover: previewBook.cover,
            }
          : null
      }
      onClose={() => setCollectionModalOpen(false)}
    />
    </>
  )
}
