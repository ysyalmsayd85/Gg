"use client"

import { AnimatePresence, motion } from "framer-motion"
import { Plus, BookMarked, Download, Eye, FileUp } from "lucide-react"
import { CollectionCard } from "./collection-card"
import { LibraryTabs } from "./library-tabs"
import { LibraryGrid } from "./library-grid"
import { LibraryList } from "./library-list"
import { OfflineStorageCard } from "./offline-storage-card"
import { EmptyState } from "@/components/ui/empty-state"
import { useLanguage } from '@/lib/hooks/use-language'
import type {
  Collection,
  LibraryBook,
  LibrarySort,
  LibraryTab,
  LibraryTabId,
  LibraryView,
} from "./types"

interface MyLibraryScreenProps {
  collections: Collection[]
  tabs: LibraryTab[]
  activeTab: LibraryTabId
  books: LibraryBook[]
  view: LibraryView
  sort: LibrarySort
  search: string
  onTabChange: (id: LibraryTabId) => void
  onViewChange: (view: LibraryView) => void
  onSortChange: (sort: LibrarySort) => void
  onSearchChange: (value: string) => void
  onCreateCollection: () => void
  onOpenCollection: (collection: Collection) => void
  onOpenBook?: (book: LibraryBook) => void
  onAddToCollection?: (book: LibraryBook) => void
  onRemove?: (book: LibraryBook) => void
  onRemoveDownload?: (book: LibraryBook) => void
  onRemoveAllDownloads?: () => void
  onRead?: (book: LibraryBook) => void
  onExplore?: () => void
  onViewSubmissions?: () => void
}

export function MyLibraryScreen({
  collections,
  tabs,
  activeTab,
  books,
  view,
  sort,
  search,
  onTabChange,
  onViewChange,
  onSortChange,
  onSearchChange,
  onCreateCollection,
  onOpenCollection,
  onOpenBook,
  onAddToCollection,
  onRemove,
  onRemoveDownload,
  onRemoveAllDownloads,
  onRead,
  onExplore,
  onViewSubmissions,
}: MyLibraryScreenProps) {
  const { t } = useLanguage()
  const emptyCopy = (): { title: string; description: string; cta: string; icon: React.ReactNode } => {
    const copies: Record<string, { title: string; description: string; cta: string; icon: React.ReactNode }> = {
      saved: {
        title: t('library.empty_saved'),
        description: t('library.empty_saved_hint'),
        cta: t('library.empty_saved_cta'),
        icon: <BookMarked className="size-7" />,
      },
      downloaded: {
        title: t('library.empty_downloaded'),
        description: t('library.empty_downloaded_hint'),
        cta: t('library.empty_downloaded_cta'),
        icon: <Download className="size-7" />,
      },
      recent: {
        title: t('library.empty_recent'),
        description: t('library.empty_recent_hint'),
        cta: t('library.empty_recent_cta'),
        icon: <Eye className="size-7" />,
      },
    }
    return copies[activeTab] || copies.saved
  }
  const empty = emptyCopy()

  return (
    <div className="relative min-h-dvh bg-background">
      {/* Shelf visual — warm wood/warm tones behind the content */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-2/3"
        style={{
          background: `linear-gradient(
            180deg,
            transparent 0%,
            oklch(0.35 0.05 60 / 4%) 20%,
            oklch(0.35 0.05 60 / 8%) 50%,
            oklch(0.35 0.05 60 / 6%) 80%,
            transparent 100%
          )`,
        }}
      />
      {/* Shelf line accent */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-[15%] -z-10 h-px"
        style={{
          background: 'linear-gradient(90deg, transparent, oklch(0.5 0.08 60 / 15%), transparent)',
        }}
      />

      {/* Ambient brand glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-64"
        style={{ background: 'linear-gradient(to bottom, color-mix(in oklch, var(--primary) 18%, transparent) 0%, transparent 100%)' }}
      />

      <div className="relative mx-auto w-full max-w-5xl px-4 py-6">
        <header className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">{t('library.my_library')}</h1>
            <p className="text-sm text-muted-foreground">{t('library.my_library_subtitle')}</p>
          </div>
          {onViewSubmissions && (
            <button
              type="button"
              onClick={onViewSubmissions}
              className="flex shrink-0 items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
            >
              <FileUp className="size-4" />
              {t('publish.my_submissions')}
            </button>
          )}
        </header>

        {/* Collections section */}
        <section aria-labelledby="collections-heading" className="mb-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="collections-heading" className="text-lg font-bold text-foreground">
              {t('library.collections')}
            </h2>
            <button
              type="button"
              onClick={onCreateCollection}
              className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-transform hover:scale-105 active:scale-95"
            >
              <Plus className="size-4" />
              {t('library.create_collection_short')}
            </button>
          </div>

          {collections.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {collections.map((collection, i) => (
                <CollectionCard
                  key={collection.id}
                  collection={collection}
                  onOpen={onOpenCollection}
                  colSpan={i === 0 && collection.bookCount >= 3 ? 'md:col-span-2 md:row-span-2' : undefined}
                />
              ))}
            </div>
          ) : (
            <div className="glass-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-8 text-center">
              <p className="text-sm text-muted-foreground glass-text">{t('library.no_collections')}</p>
              <button
                type="button"
                onClick={onCreateCollection}
                className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                <Plus className="size-4" />
                {t('library.create_first_collection')}
              </button>
            </div>
          )}
        </section>

        {/* Library tabs + view */}
        <section aria-labelledby="library-heading">
          <h2 id="library-heading" className="sr-only">
            {t('library.sr_library_books')}
          </h2>

          <LibraryTabs
            tabs={tabs}
            activeTab={activeTab}
            onTabChange={onTabChange}
            view={view}
            onViewChange={onViewChange}
            sort={sort}
            onSortChange={onSortChange}
            search={search}
            onSearchChange={onSearchChange}
          />

          {/* Offline tab: storage summary + one control to free all offline storage */}
          {activeTab === 'downloaded' ? (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <OfflineStorageCard count={books.length} />
              {books.length > 0 && onRemoveAllDownloads ? (
                <button
                  type="button"
                  onClick={onRemoveAllDownloads}
                  className="text-xs font-semibold text-muted-foreground underline decoration-dotted underline-offset-2 transition-colors hover:text-foreground"
                >
                  {t('library.remove_all_downloads')}
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="mt-5">
            {books.length === 0 ? (
              <EmptyState
                variant="empty-library"
                title={empty.title}
                message={empty.description}
                action={
                  <button
                    type="button"
                    onClick={() => onExplore?.()}
                    className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                  >
                    {empty.cta}
                  </button>
                }
              />
            ) : (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${activeTab}-${view}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  {view === "grid" ? (
                    <LibraryGrid books={books} onOpenBook={onOpenBook} onAddToCollection={onAddToCollection} onRemove={onRemove} onRemoveDownload={onRemoveDownload} onRead={onRead} />
                  ) : (
                    <LibraryList books={books} onOpenBook={onOpenBook} onAddToCollection={onAddToCollection} onRemove={onRemove} onRemoveDownload={onRemoveDownload} onRead={onRead} />
                  )}
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
