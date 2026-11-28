'use client'

import type { TranslationPopupData } from '@/lib/types/vocabulary'

const DB_NAME = 'bayan-translation-cache'
const DB_VERSION = 1
const STORE_NAME = 'translations'
const TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days
const MAX_ENTRIES = 1000

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' })
        store.createIndex('updatedAt', 'updatedAt', { unique: false })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

interface CacheEntry {
  key: string
  data: TranslationPopupData & { translatedText: string }
  updatedAt: number
}

function cacheKey(text: string, to: string, hasContext: boolean): string {
  return `${text}|${to}|${hasContext ? 'ctx' : 'word'}`
}

export async function getCachedTranslation(
  text: string,
  to: string,
  hasContext: boolean,
): Promise<(TranslationPopupData & { translatedText: string }) | null> {
  try {
    const db = await openDB()
    return new Promise((resolve, reject) => {
      const key = cacheKey(text, to, hasContext)
      const tx = db.transaction(STORE_NAME, 'readonly')
      const request = tx.objectStore(STORE_NAME).get(key)
      request.onsuccess = () => {
        db.close()
        const entry = request.result as CacheEntry | undefined
        if (!entry) return resolve(null)
        if (Date.now() - entry.updatedAt > TTL_MS) {
          deleteFromCache(text, to, hasContext)
          return resolve(null)
        }
        resolve(entry.data)
      }
      request.onerror = () => { db.close(); reject(request.error) }
    })
  } catch {
    return null
  }
}

export async function setCachedTranslation(
  text: string,
  to: string,
  data: TranslationPopupData & { translatedText: string },
  hasContext: boolean,
): Promise<void> {
  try {
    const db = await openDB()
    return new Promise((resolve, reject) => {
      const key = cacheKey(text, to, hasContext)
      const entry: CacheEntry = { key, data, updatedAt: Date.now() }
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      store.put(entry)
      // Evict old entries if over limit
      const countReq = store.count()
      countReq.onsuccess = () => {
        if (countReq.result > MAX_ENTRIES) {
          const idx = store.index('updatedAt')
          const cursor = idx.openCursor()
          let toDelete = countReq.result - MAX_ENTRIES
          cursor.onsuccess = () => {
            const c = cursor.result
            if (c && toDelete > 0) {
              c.delete()
              toDelete--
              c.continue()
            }
          }
        }
      }
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => { db.close(); reject(tx.error) }
    })
  } catch {
    // Silent fail — cache is best-effort
  }
}

async function deleteFromCache(text: string, to: string, hasContext: boolean): Promise<void> {
  try {
    const db = await openDB()
    const key = cacheKey(text, to, hasContext)
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(key)
    tx.oncomplete = () => db.close()
    tx.onerror = () => db.close()
  } catch {
    // Silent
  }
}

export async function clearTranslationCache(): Promise<void> {
  try {
    const db = await openDB()
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).clear()
    tx.oncomplete = () => db.close()
    tx.onerror = () => db.close()
  } catch {
    // Silent
  }
}
