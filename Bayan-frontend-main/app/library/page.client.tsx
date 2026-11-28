"use client"


import { useMemo, useState, useCallback, useEffect } from "react"
import Image from "next/image"
import { useRouter, usePathname } from "next/navigation"
import { AnimatePresence, motion } from "framer-motion"
import { toast } from "sonner"
import { Skeleton } from "@/components/ui/skeleton"
import { MyLibraryScreen } from "@/components/library/my-library-screen"
import { CreateCollectionModal } from "@/components/library/create-collection-modal"
import { AddToCollectionModal } from "@/components/library/add-to-collection-modal"
import { RemoveBookModal } from "@/components/library/remove-book-modal"
import { RemoveDownloadsModal } from "@/components/library/remove-downloads-modal"
import { CollectionDetailScreen } from "@/components/library/collection-detail-screen"
import { useLibrary } from "@/lib/hooks/use-library"
import { libraryApi } from "@/lib/api/library"
import { isFeatureEnabled } from '@/lib/feature-flags'
import { useLanguage } from "@/lib/hooks/use-language"
import { useAuthStore } from '@/lib/stores/auth-store'
import { authRedirectUrl } from '@/lib/utils/redirect'
import type { Collection, LibraryBook } from "@/components/library/types"

function Spinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  )
}

function LibraryFeatureDisabled() {
  const { t } = useLanguage()
  return (
    <main className="flex min-h-screen items-center justify-center">
      <p className="text-muted-foreground">{t('common.feature_disabled')}</p>
    </main>
  )
}

function LibraryPageContent() {
  const router = useRouter()
  const pathname = usePathname()
  const { t } = useLanguage()
  const { isAuthenticated, isInitialized } = useAuthStore()
  const library = useLibrary()
  const [openCollectionId, setOpenCollectionId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null)
  const [newName, setNewName] = useState("")
  const [newDescription, setNewDescription] = useState("")
  const [recentlyViewed, setRecentlyViewed] = useState<LibraryBook[]>([])
  const [collectionBook, setCollectionBook] = useState<LibraryBook | null>(null)
  const [removeCandidate, setRemoveCandidate] = useState<LibraryBook | null>(null)
  const [collectionError, setCollectionError] = useState<string | null>(null)
  const [confirmRemoveAll, setConfirmRemoveAll] = useState(false)

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace(authRedirectUrl(pathname))
    }
  }, [isInitialized, isAuthenticated, router, pathname])

  useEffect(() => {
    let cancelled = false
    libraryApi.getRecentlyViewed()
      .then((books) => {
        if (!cancelled) setRecentlyViewed(books)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  const openCollection = useMemo(
    () => library.collections.find((c) => c.id === openCollectionId) ?? null,
    [library.collections, openCollectionId],
  )

  const handleCreateCollection = useCallback(() => {
    setEditingCollection(null)
    setNewName("")
    setNewDescription("")
    setModalOpen(true)
  }, [])

  const handleEditCollection = useCallback((collection: Collection) => {
    setEditingCollection(collection)
    setNewName(collection.name)
    setNewDescription(collection.description || "")
    setModalOpen(true)
  }, [])

  const handleSaveCollection = useCallback(async () => {
    if (!newName.trim()) return
    // createCollection / updateCollection roll the store back on failure and
    // re-throw, so the modal has to stay open and say why — otherwise a rejected
    // save looked identical to a successful one.
    setCollectionError(null)
    try {
      if (editingCollection) {
        await library.updateCollection(editingCollection.id, {
          name: newName.trim(),
          description: newDescription.trim() || undefined,
        })
      } else {
        await library.createCollection(newName.trim(), newDescription.trim() || undefined)
      }
      setNewName("")
      setNewDescription("")
      setModalOpen(false)
      setEditingCollection(null)
    } catch {
      setCollectionError(t('library.collection_update_error'))
    }
  }, [newName, newDescription, editingCollection, library.createCollection, library.updateCollection, t])

  const handleDeleteCollection = useCallback(
    async (collection: Collection) => {
      await library.deleteCollection(collection.id)
      setOpenCollectionId(null)
    },
    [library.deleteCollection],
  )

  const handleOpenBook = useCallback((book: LibraryBook) => {
    router.push(`/book/${book.id}`)
  }, [router])

  const handleReadBook = useCallback((book: LibraryBook) => {
    router.push(`/reader?bookId=${book.id}`)
  }, [router])

  const handleRemoveDownload = useCallback(async (book: LibraryBook) => {
    await library.removeDownload(book)
    toast.success(t('library.remove_download_success'))
  }, [library.removeDownload, t])

  // FP-2.2: free all offline storage from one action on the Downloads tab.
  // Irreversible and bulk, so the inline control only opens the confirmation;
  // the actual wipe runs from RemoveDownloadsModal's confirm button.
  const handleRequestRemoveAllDownloads = useCallback(() => {
    setConfirmRemoveAll(true)
  }, [])

  const handleRemoveAllDownloads = useCallback(async () => {
    setConfirmRemoveAll(false)
    await library.removeAllDownloads()
    toast.success(t('library.remove_all_downloads'))
  }, [library.removeAllDownloads, t])

  // T1.6: the card ⋮ opens a real menu — Open · Add to collection · Remove.
  // Removal requires explicit confirmation (RemoveBookModal) and offers a
  // toast undo afterwards; no path unsaves a book silently anymore.
  const handleAddToCollection = useCallback((book: LibraryBook) => {
    setCollectionBook(book)
  }, [])

  const handleConfirmRemove = useCallback(async () => {
    const book = removeCandidate
    if (!book) return
    setRemoveCandidate(null)
    try {
      await library.toggleSave(book)
    } catch {
      toast.error(t('library.remove_book_error'))
      return
    }
    toast.success(t('library.remove_book_success', { title: book.title }), {
      action: {
        label: t('settings.undo'),
        onClick: () => {
          void library.toggleSave(book).catch(() => {
            toast.error(t('library.remove_book_error'))
          })
        },
      },
      duration: 6000,
    })
  }, [removeCandidate, library.toggleSave, t])

  if (!isInitialized || !isAuthenticated) {
    return <Spinner />
  }

  if (library.loading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Skeleton className="mb-6 h-8 w-48" />
        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="mb-4 h-10 w-64" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="aspect-[3/4] rounded-xl" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      </main>
    )
  }

  return (
    <main>
      <MyLibraryScreen
        collections={library.collections}
        tabs={library.tabs}
        activeTab={library.activeTab}
        books={library.books}
        view={library.view}
        sort={library.sort}
        search={library.search}
        onTabChange={library.setActiveTab}
        onViewChange={library.setView}
        onSortChange={library.setSort}
        onSearchChange={library.setSearch}
        onCreateCollection={handleCreateCollection}
        onOpenCollection={(c) => setOpenCollectionId(c.id)}
        onOpenBook={handleOpenBook}
        onAddToCollection={handleAddToCollection}
        onRemove={(book) => setRemoveCandidate(book)}
        onRemoveDownload={handleRemoveDownload}
        onRemoveAllDownloads={handleRequestRemoveAllDownloads}
        onRead={handleReadBook}
        onExplore={() => router.push('/explore')}
        onViewSubmissions={
          isFeatureEnabled('SELF_PUBLISHING')
            ? () => router.push('/library/submissions')
            : undefined
        }
      />

      {recentlyViewed.length > 0 && (
        <section className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
          <h2 className="mb-3 text-lg font-bold text-foreground">{t('library.recently_viewed')}</h2>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {recentlyViewed.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => handleOpenBook(book)}
                className="glass flex w-40 shrink-0 flex-col rounded-xl p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="mb-2 aspect-[3/4] w-full overflow-hidden rounded-lg bg-muted">
                  <Image
                    src={book.cover || '/placeholder.svg'}
                    alt={book.title}
                    width={160}
                    height={213}
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="truncate text-sm font-semibold text-foreground">{book.title}</p>
                <p className="truncate text-xs text-muted-foreground">{book.author}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      <CreateCollectionModal
        open={modalOpen}
        name={newName}
        description={newDescription}
        error={collectionError}
        onNameChange={(v) => { setNewName(v); if (collectionError) setCollectionError(null) }}
        onDescriptionChange={setNewDescription}
        onSave={handleSaveCollection}
        onCancel={() => { setModalOpen(false); setEditingCollection(null); setCollectionError(null) }}
      />

      <AddToCollectionModal
        open={!!collectionBook}
        book={collectionBook}
        onClose={() => setCollectionBook(null)}
      />

      <RemoveBookModal
        book={removeCandidate}
        onConfirm={handleConfirmRemove}
        onCancel={() => setRemoveCandidate(null)}
      />

      <RemoveDownloadsModal
        open={confirmRemoveAll}
        onConfirm={handleRemoveAllDownloads}
        onCancel={() => setConfirmRemoveAll(false)}
      />

      <AnimatePresence>
        {openCollection ? (
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            // DesktopNav is a `sticky top-0 z-50` band ~53px tall, and this
            // sub-screen is a `fixed inset-0` overlay — so its own sticky header
            // started at y=0 and the Edit/Delete collection buttons rendered
            // *underneath* the nav (measured: elementFromPoint at the Edit
            // button's centre returned the <nav>). Start the overlay below the
            // nav instead of stacking over it, which also keeps the
            // z-40 overlay under the z-60 modals and the z-50 dropdown portals.
            className="fixed inset-x-0 bottom-0 top-0 z-40 overflow-y-auto lg:top-[3.3125rem]"
          >
            <CollectionDetailScreen
              collection={openCollection}
              onBack={() => setOpenCollectionId(null)}
              onEdit={handleEditCollection}
              onDelete={handleDeleteCollection}
              onOpenBook={handleOpenBook}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </main>
  )
}

export default function LibraryPage() {
  if (!isFeatureEnabled('LIBRARY')) {
    return <LibraryFeatureDisabled />
  }
  return <LibraryPageContent />
}
