import type { Book, SearchSuggestion } from '@/lib/types/explore'

export function deriveSuggestionsFromBooks(
  books: Book[],
  limit = 8,
): SearchSuggestion[] {
  const seen = new Set<string>()
  const suggestions: SearchSuggestion[] = []
  for (const book of books) {
    for (const [label, type] of [
      [book.title, 'book'],
      [book.author, 'author'],
    ] as const) {
      const trimmed = label?.trim()
      if (!trimmed) continue
      const key = trimmed.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      suggestions.push({ id: `live-${suggestions.length}`, label: trimmed, type })
      if (suggestions.length >= limit) return suggestions
    }
  }
  return suggestions
}
