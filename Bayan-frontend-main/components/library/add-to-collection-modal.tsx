'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, FolderPlus, Loader2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/lib/hooks/use-language'
import { libraryApi } from '@/lib/api/library'
import * as db from '@/lib/db/indexed-db'
import { useLibraryStore } from '@/lib/stores/library-store'
import type { Collection, LibraryBook } from './types'

type ModalBook = Pick<LibraryBook, 'id' | 'title' | 'author'> & { cover?: string }

type AddToCollectionModalProps = {
  open: boolean
  book: ModalBook | null
  onClose: () => void
}

export function AddToCollectionModal({ open, book, onClose }: AddToCollectionModalProps) {
  const { t } = useLanguage()
  const [collections, setCollections] = useState<Collection[]>([])
  const [memberIds, setMemberIds] = useState<Set<string>>(new Set())
  const [loadingCollections, setLoadingCollections] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [error, setError] = useState<string | null>(null)

  // Load collections and this book's membership each time the picker opens.
  useEffect(() => {
    if (!open || !book) return
    const target = book
    let cancelled = false

    async function load() {
      setLoadingCollections(true)
      setError(null)
      let cols: Collection[] = []
      try {
        cols = await libraryApi.getCollections()
        if (cancelled) return
      } catch {
        try {
          cols = await db.getAllCollections()
          if (cancelled) return
        } catch {
          if (!cancelled) {
            setCollections([])
            setMemberIds(new Set())
            setLoadingCollections(false)
          }
          return
        }
      }

      const members = new Set<string>()
      await Promise.all(
        cols.map(async (c) => {
          if (c.books?.some((b) => b.id === target.id)) {
            members.add(c.id)
            return
          }
          try {
            const localBooks = await db.getCollectionBooks(c.id)
            if (localBooks.some((b) => b.id === target.id)) members.add(c.id)
          } catch {
            // local membership unavailable — rely on API data only
          }
        }),
      )
      if (cancelled) return
      setCollections(cols)
      setMemberIds(members)
      setLoadingCollections(false)
    }

    load()
    return () => { cancelled = true }
  }, [open, book])

  const toLibraryBook = (): LibraryBook => ({
    id: book?.id || '',
    title: book?.title || '',
    author: book?.author || '',
    cover: book?.cover || '/placeholder.svg',
  })

  // Core add/remove shared by toggling and by create-and-add. Applies the
  // change optimistically everywhere (local state, global store, IndexedDB,
  // API) and rolls every layer back when any write fails.
  const applyMembership = async (collection: Collection, shouldAdd: boolean) => {
    if (!book) return
    const store = useLibraryStore.getState()
    setPendingId(collection.id)
    setError(null)
    try {
      if (shouldAdd) {
        store.addToCollection(collection.id, toLibraryBook())
        await Promise.all([
          db.addBookToCollection(collection.id, book.id),
          libraryApi.addBookToCollection(collection.id, book.id),
        ])
      } else {
        store.removeFromCollection(collection.id, book.id)
        await Promise.all([
          db.removeBookFromCollection(collection.id, book.id),
          libraryApi.removeBookFromCollection(collection.id, book.id),
        ])
      }
      // Success — commit the membership state (no-op if already flipped).
      setMemberIds((prev) => {
        const next = new Set(prev)
        if (shouldAdd) next.add(collection.id)
        else next.delete(collection.id)
        return next
      })
    } catch {
      if (shouldAdd) {
        store.removeFromCollection(collection.id, book.id)
      } else {
        store.addToCollection(collection.id, toLibraryBook())
      }
      setMemberIds((prev) => {
        const next = new Set(prev)
        if (shouldAdd) next.delete(collection.id)
        else next.add(collection.id)
        return next
      })
      setError(t('library.collection_update_error'))
    } finally {
      setPendingId(null)
    }
  }

  const toggleMembership = (collection: Collection) => {
    if (pendingId) return
    const isMember = memberIds.has(collection.id)
    setMemberIds((prev) => {
      const next = new Set(prev)
      if (isMember) next.delete(collection.id)
      else next.add(collection.id)
      return next
    })
    applyMembership(collection, !isMember)
  }

  const createAndAdd = async () => {
    const name = newName.trim()
    if (!name || creating || pendingId) return
    setCreating(true)
    setError(null)

    const tempId = `col-${Date.now()}`
    const newCol: Collection = {
      id: tempId,
      name,
      covers: [],
      bookCount: 0,
      books: [],
    }
    useLibraryStore.getState().addCollection(newCol)
    setCollections((prev) => [...prev, newCol])
    setNewName('')

    try {
      // Capture the server-returned collection so we persist the REAL id, not
      // the temporary `col-<timestamp>` id. Using the temp id makes the
      // subsequent addBookToCollection call 404 on the backend (see 1.2).
      const serverCol = await libraryApi.createCollection({ name })
      const realId = serverCol.id
      let finalized: Collection
      if (realId && realId !== tempId) {
        finalized = { ...newCol, id: realId }
        // Replace the temp collection with the server-id one in every layer.
        useLibraryStore.getState().removeCollection(tempId)
        useLibraryStore.getState().addCollection(finalized)
        setCollections((prev) => prev.map((c) => (c.id === tempId ? finalized : c)))
        await db.saveCollection(finalized)
      } else {
        finalized = newCol
        await db.saveCollection(newCol)
      }
      await applyMembership(finalized, true)
    } catch {
      useLibraryStore.getState().removeCollection(tempId)
      setCollections((prev) => prev.filter((c) => c.id !== tempId))
      setError(t('library.collection_update_error'))
    } finally {
      setCreating(false)
    }
  }

  return (
    <AnimatePresence>
      {open && book ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-to-collection-title"
        >
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-foreground/40 backdrop-blur-sm"
        />

        {/* Panel */}
        <motion.div
          initial={{ opacity: 0, y: 32, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 340, damping: 30 }}
          className="glass-surface relative z-10 flex w-full max-w-md flex-col gap-4 rounded-3xl p-6 shadow-xl"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <FolderPlus className="size-5" />
              </div>
              <div className="min-w-0">
                <h2 id="add-to-collection-title" className="text-lg font-bold text-foreground glass-text-strong">
                  {t('library.add_to_collection')}
                </h2>
                <p className="truncate text-xs text-muted-foreground glass-text">{book.title}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-5" />
            </button>
          </div>

          {loadingCollections ? (
            <div className="flex flex-col gap-2" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-12 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : (
            <ul className="no-scrollbar flex max-h-64 flex-col gap-2 overflow-y-auto">
              {collections.length === 0 ? (
                <li className="rounded-xl bg-muted/40 px-4 py-3 text-sm text-muted-foreground glass-text">
                  {t('library.no_collections')}
                </li>
              ) : (
                collections.map((c) => {
                  const isMember = memberIds.has(c.id)
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isMember}
                        disabled={pendingId === c.id}
                        onClick={() => toggleMembership(c)}
                        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-start text-sm font-medium transition-all ${
                          isMember
                            ? 'border-secondary/60 bg-secondary/10 text-secondary'
                            : 'border-border bg-background/70 text-foreground hover:border-primary/40'
                        } disabled:opacity-60`}
                      >
                        <span className="truncate">{c.name}</span>
                        {pendingId === c.id ? (
                          <Loader2 className="size-4 shrink-0 animate-spin" />
                        ) : (
                          <Check
                            className={`size-4 shrink-0 ${isMember ? '' : 'opacity-25'}`}
                            aria-hidden
                          />
                        )}
                      </button>
                    </li>
                  )
                })
              )}
            </ul>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault()
              createAndAdd()
            }}
            className="flex items-center gap-2 border-t border-border/60 pt-4"
          >
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t('library.new_collection_name')}
              aria-label={t('library.new_collection_name')}
              className="min-w-0 flex-1 rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
            />
            <Button
              type="submit"
              size="sm"
              disabled={!newName.trim() || creating}
              className="shrink-0 gap-1.5 rounded-xl"
            >
              {creating ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FolderPlus className="size-4" />
              )}
              {t('library.create_and_add')}
            </Button>
          </form>
        </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  )
}
