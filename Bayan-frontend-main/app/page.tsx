'use client'

import { useEffect, useMemo, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useBooks } from '@/lib/hooks/use-books'
import { useCategories } from '@/lib/hooks/use-categories'
import { useSearch } from '@/lib/hooks/use-search'
import { useAuthStore } from '@/lib/stores/auth-store'
import { deriveSuggestionsFromBooks } from '@/lib/utils/search-suggestions'
import { ExploreScreen } from '@/components/explore/explore-screen'
import { Skeleton } from '@/components/ui/skeleton'

export default function Page() {
  const router = useRouter()
  const { categories, trendingBooks, categoriesLoading, booksLoading, error } = useBooks()
  const { categoryTree, languageOptions, yearBounds } = useCategories()
  const { submitSearch, recentSearches } = useSearch()
  const { user, isAuthenticated, isInitialized } = useAuthStore()

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace('/auth')
    }
  }, [isInitialized, isAuthenticated, router])

  const rootCategoryIds = useMemo(
    () => new Set(categoryTree.map((c) => c.id)),
    [categoryTree],
  )

  const rootCategories = useMemo(
    () => categories.filter((c) => rootCategoryIds.has(c.id)),
    [categories, rootCategoryIds],
  )

  const handleSearch = useCallback((query: string) => {
    if (query.trim()) {
      submitSearch(query)
      router.push(`/explore?q=${encodeURIComponent(query)}`)
    }
  }, [submitSearch, router])

  const handleCategoryClick = (id: string) => {
    router.push(`/explore?category=${encodeURIComponent(id)}`)
  }

  if (!isInitialized || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-full max-w-5xl space-y-6 px-4">
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="aspect-[3/4] rounded-xl" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <ExploreScreen
      userName={user?.display_name}
      categories={rootCategories}
      trendingBooks={trendingBooks}
      searchSuggestions={deriveSuggestionsFromBooks(trendingBooks)}
      recentSearches={recentSearches}
      categoryTree={categoryTree}
      languageOptions={languageOptions}
      yearBounds={yearBounds}
      loading={categoriesLoading || booksLoading}
      error={error}
      onSearch={handleSearch}
      onCategoryClick={handleCategoryClick}
    />
  )
}
