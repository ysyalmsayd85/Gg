'use client'

import { useState, useEffect, useMemo } from 'react'
import { booksApi } from '@/lib/api/books'
import type { CategoryOut } from '@/lib/types/api'

export interface CategoryNode {
  id: string
  name: string
  count: number
  bg?: string
  fg?: string
  gradientFrom?: string
  gradientTo?: string
  children?: CategoryNode[]
}

export interface LanguageOption {
  id: string
  label: string
}

export function useCategories() {
  const [categories, setCategories] = useState<CategoryOut[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    booksApi.getCategories()
      .then((res) => {
        if (!cancelled) {
          setCategories(res.data)
          setError(null)
        }
      })
      .catch(() => {
        if (!cancelled) setError('Failed to load categories')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  function buildTree(items: CategoryOut[]): CategoryNode[] {
    const map = new Map<number, CategoryNode>()
    const roots: CategoryNode[] = []

    for (const item of items) {
      map.set(item.id, { id: String(item.id), name: item.name, count: 0, children: [] })
    }

    for (const item of items) {
      const node = map.get(item.id)!
      if (item.parent_id !== null) {
        const parent = map.get(item.parent_id)
        if (parent) {
          parent.children!.push(node)
        } else {
          roots.push(node)
        }
      } else {
        roots.push(node)
      }
    }

    return roots
  }

  const categoryTree: CategoryNode[] = useMemo(() => buildTree(categories), [categories])

  const languageOptions: LanguageOption[] = useMemo(() => [
    { id: 'ar', label: 'العربية' },
    { id: 'en', label: 'English' },
  ], [])

  const yearBounds = useMemo(() => ({ min: 1900, max: new Date().getFullYear() }), [])

  return { categories, categoryTree, languageOptions, yearBounds, loading, error }
}
