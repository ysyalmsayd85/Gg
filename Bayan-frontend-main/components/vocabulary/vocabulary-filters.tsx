'use client'

import { Search } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { useVocabularyStore } from '@/lib/stores/vocabulary-store'
import type { LearningStatus } from '@/lib/types/vocabulary'

const STATUS_TABS: { key: LearningStatus | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'new', label: 'New' },
  { key: 'learning', label: 'Learning' },
  { key: 'due', label: 'Due' },
  { key: 'difficult', label: 'Difficult' },
  { key: 'mastered', label: 'Mastered' },
]

export function VocabularyFilters() {
  const { t } = useLanguage()
  const searchQuery = useVocabularyStore((s) => s.searchQuery)
  const statusFilter = useVocabularyStore((s) => s.statusFilter)
  const setSearchQuery = useVocabularyStore((s) => s.setSearchQuery)
  const setStatusFilter = useVocabularyStore((s) => s.setStatusFilter)
  const getUniqueBooks = useVocabularyStore((s) => s.getUniqueBooks)
  const getUniqueLanguages = useVocabularyStore((s) => s.getUniqueLanguages)
  const bookFilter = useVocabularyStore((s) => s.bookFilter)
  const languageFilter = useVocabularyStore((s) => s.languageFilter)
  const setBookFilter = useVocabularyStore((s) => s.setBookFilter)
  const setLanguageFilter = useVocabularyStore((s) => s.setLanguageFilter)
  const sortBy = useVocabularyStore((s) => s.sortBy)
  const setSortBy = useVocabularyStore((s) => s.setSortBy)

  const books = getUniqueBooks()
  const languages = getUniqueLanguages()

  const tabs = STATUS_TABS.map((tab) => ({
    ...tab,
    label: t(`vocab.tab_${tab.key}`) ?? tab.label,
  }))

  return (
    <div className="space-y-3">
      {/* Search */}
      <div className="relative">
        <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('vocab.search_placeholder') ?? 'Search words...'}
          className="w-full rounded-lg border bg-muted/30 py-2 ps-9 pe-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
        />
      </div>

      {/* Status tabs */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === tab.key
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Book + Language filters + Sort */}
      <div className="flex flex-wrap gap-2">
        {books.length > 1 && (
          <select
            value={bookFilter}
            onChange={(e) => setBookFilter(e.target.value)}
            aria-label={t('vocab.filter_book')}
            className="rounded-lg border bg-muted/30 px-2 py-1 text-xs outline-none focus:border-primary"
          >
            <option value="all">{t('vocab.all_books') ?? 'All books'}</option>
            {books.map((b) => (
              <option key={b.id} value={b.id}>{b.title}</option>
            ))}
          </select>
        )}

        {languages.length > 1 && (
          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            aria-label={t('vocab.filter_language')}
            className="rounded-lg border bg-muted/30 px-2 py-1 text-xs outline-none focus:border-primary"
          >
            <option value="all">{t('vocab.all_languages') ?? 'All languages'}</option>
            {languages.map((lang) => (
              <option key={lang} value={lang}>{lang}</option>
            ))}
          </select>
        )}

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          aria-label={t('vocab.sort_label')}
          className="rounded-lg border bg-muted/30 px-2 py-1 text-xs outline-none focus:border-primary"
        >
          <option value="date">{t('vocab.sort_date') ?? 'Newest first'}</option>
          <option value="alphabetical">{t('vocab.sort_alpha') ?? 'A–Z'}</option>
          <option value="status">{t('vocab.sort_status') ?? 'By status'}</option>
          <option value="nextReview">{t('vocab.sort_review') ?? 'Next review'}</option>
        </select>
      </div>
    </div>
  )
}
