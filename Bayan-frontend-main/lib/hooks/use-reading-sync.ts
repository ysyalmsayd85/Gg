'use client'

import { useCallback, useEffect, useRef } from 'react'
import { useReaderStore } from '@/lib/stores/reader-store'
import { readingProgressApi, type ReadingProgressRecord } from '@/lib/api/reading-progress'
import { getAccessToken } from '@/lib/api/client'
import { decodeJwtPayload } from '@/lib/utils/jwt'
import {
  getAllPendingProgress,
  removePendingProgress,
  stagePendingProgress,
} from '@/lib/db/indexed-db'
import { API_BASE_URL } from '@/lib/api/constants'
import { isFeatureEnabled } from '@/lib/feature-flags'

const SYNC_DEBOUNCE_MS = 2000

// The SW listens for a `sync` event tagged 'reading-progress-sync' and replays
// the queue it read from the same IndexedDB store (it is only registered in
// production, where the SW is active).
const PROGRESS_SYNC_TAG = 'reading-progress-sync'

// FP-2.4 (Stage 5.5): reading progress written while offline is staged in
// IndexedDB (keyed per book, deduped) and replayed when connectivity returns —
// either in-page on the next online/visible event, or by the service worker's
// `sync` handler when the tab is closed. A short-lived access token is stored
// alongside so the SW replay can authenticate without any in-tab state.
async function registerProgressSync() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  try {
    const registration = await navigator.serviceWorker.ready
    // SyncManager is only available on secure contexts with an active SW.
    if ('sync' in registration) {
      await (registration.sync as { register: (tag: string) => Promise<void> }).register(PROGRESS_SYNC_TAG)
    }
  } catch {
    // sync unavailable (unsupported/private mode) — in-page replay still works
  }
}

export function computePercent(page: number, totalPages?: number | null): number | undefined {
  if (!totalPages || totalPages <= 0) return undefined
  return Math.min(100, Math.max(0, Math.round((page / totalPages) * 100)))
}

// Resolves which position the reader should open at: the newer of the local
// position and the server record (server wins when its updated_at is more
// recent). The adopted server page is persisted locally and returned; returns
// null when the flag is off, the server has nothing newer, or the lookup fails
// (offline / endpoint not live yet) so local behaviour is preserved.
export async function resolveStartPosition(
  bookId: string,
  maxPage?: number,
): Promise<number | null> {
  if (!isFeatureEnabled('READING_PROGRESS_SYNC')) return null
  const local = useReaderStore.getState().readPosition(bookId)
  let server: ReadingProgressRecord | null
  try {
    server = await readingProgressApi.get(bookId)
  } catch {
    return null
  }
  if (!server || !Number.isFinite(server.page) || server.page < 1) return null

  const serverTime = Date.parse(server.updated_at)
  if (local && local.timestamp >= (Number.isNaN(serverTime) ? Infinity : serverTime)) return null

  const adopted = Math.min(Math.floor(server.page), maxPage ?? Infinity)
  useReaderStore.getState().savePosition(adopted, bookId)
  return adopted
}

export function useReadingSync() {
  const bookId = useReaderStore((s) => s.bookId)
  const currentPage = useReaderStore((s) => s.bookMeta?.currentPage ?? null)

  const enabled = isFeatureEnabled('READING_PROGRESS_SYNC')
  const lastSyncedRef = useRef<number | null>(null)
  const dirtyRef = useRef(false)
  const inFlightRef = useRef(false)

  const flush = useCallback(async () => {
    if (!enabled || !bookId || inFlightRef.current) return
    const meta = useReaderStore.getState().bookMeta
    if (!meta?.currentPage) return
    if (lastSyncedRef.current === meta.currentPage && !dirtyRef.current) return
    inFlightRef.current = true
    try {
      await readingProgressApi.put(bookId, {
        page: meta.currentPage,
        total_pages: meta.totalPages,
        percent: computePercent(meta.currentPage, meta.totalPages),
      })
      lastSyncedRef.current = meta.currentPage
      dirtyRef.current = false
      await removePendingProgress(bookId)
    } catch {
      dirtyRef.current = true
      // FP-2.4 (Stage 5.5): the push failed (offline/endpoint down) — stage it
      // in IndexedDB so it is replayed by the SW `sync` event or the next
      // in-page online event instead of being lost.
      // R13: the access token is short-lived (15-minute JWT) and its `exp` is
      // stamped alongside so the SW replay never sends an expired bearer — it
      // instead routes a refresh through the main thread (which owns the
      // /auth/refresh flow) when the stored credential has lapsed.
      const accessToken = getAccessToken() ?? undefined
      const accessTokenExpiresAt = accessToken
        ? (() => {
            const payload = decodeJwtPayload(accessToken)
            return typeof payload?.exp === 'number' ? payload.exp : undefined
          })()
        : undefined
      await stagePendingProgress({
        id: bookId,
        page: meta.currentPage,
        total_pages: meta.totalPages,
        percent: computePercent(meta.currentPage, meta.totalPages),
        updated_at: new Date().toISOString(),
        accessToken,
        accessTokenExpiresAt,
        apiBase: API_BASE_URL,
      })
      void registerProgressSync()
    } finally {
      inFlightRef.current = false
    }
  }, [bookId, enabled])

  // FP-2.4 (Stage 5.5): replays every staged offline record, dropping each one
  // that is accepted by the server (with the live, non-expired credential) and
  // keeping the rest for a later attempt.
  const flushPending = useCallback(async () => {
    if (!enabled) return
    const pending = await getAllPendingProgress()
    if (pending.length === 0) return
    let changed = false
    for (const record of pending) {
      try {
        await readingProgressApi.put(record.id, {
          page: record.page,
          total_pages: record.total_pages ?? undefined,
          percent: record.percent,
        })
        await removePendingProgress(record.id)
        changed = true
      } catch {
        // keep for the next online event / SW sync replay
      }
    }
    if (changed) void registerProgressSync()
  }, [enabled])

  // Debounced push whenever the page changes while reading.
  useEffect(() => {
    if (!enabled || !bookId || currentPage == null) return
    if (lastSyncedRef.current === currentPage) return
    dirtyRef.current = true
    const timer = setTimeout(() => { void flush() }, SYNC_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [enabled, bookId, currentPage, flush])

  // Flush pending progress when the tab is hidden, the page is unloaded,
  // or the reader unmounts.
  useEffect(() => {
    if (!enabled) return
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    const onHide = () => { void flush() }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', onHide)
      void flush()
    }
  }, [enabled, flush])

  // FP-2.4 (Stage 5.5): recover staged offline progress when the network
  // returns, the tab becomes visible again, or the hook first mounts (the app
  // may have reloaded while the queue was non-empty). Also registers the SW
  // sync tag so a closed-tab replay is armed for as long as anything is staged.
  useEffect(() => {
    if (!enabled) return
    const onOnline = () => { void flushPending() }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void flushPending()
    }
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisibility)
    void flushPending()
    void registerProgressSync()
    return () => {
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [enabled, flushPending])

  return { flush }
}