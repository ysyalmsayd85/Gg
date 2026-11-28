/* Bayan Library — Service Worker
   Generates this file to update cache version:
     node scripts/generate-sw-version.mjs

   Strategies:
   - App shell + key navigation routes precached on install.
   - Navigations: network-first, fallback to cache, then /offline.html.
   - Static assets: stale-while-revalidate.
   - API responses (/api/*): network-first, keyed per-user so one user's
     cached data is never served to another (H-4). Offline book records
     (CACHE_BOOK / CACHE_BOOKS) remain available as a last-resort fallback.
   - Messages: CACHE_BOOK / CACHE_BOOKS stores book metadata for offline display.
*/

try { self.importScripts('/sw-version.js') } catch {}
const CACHE = typeof self.CACHE_VERSION !== 'undefined' ? self.CACHE_VERSION : 'bayan-v1'
const STATIC_CACHE = CACHE + '-static'
const API_CACHE = CACHE + '-api'
const NAV_CACHE = CACHE + '-nav'

const PRECACHE = [
  '/',
  '/offline.html',
  // The offline shell loads its runtime from this external same-origin file
  // (never inline — inline scripts are blocked by the strict CSP). Precache it
  // alongside the shell so the offline fallback page is fully self-contained.
  '/offline.js',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
]

// ---- Reading-progress sync queue (Stage 5.5) ------------------------------
// The same DB the page uses (lib/db/indexed-db.ts). Keep SW_DB_VERSION in sync
// with DB_VERSION there — the upgrade handler must be identical on both sides.
const SW_DB_VERSION = 3
const PENDING_STORE = 'pendingProgress'
const PROGRESS_SYNC_TAG = 'reading-progress-sync'
// R13: how long the SW waits for an open tab to hand back a fresh access token
// before giving up on this replay (and keeping the record queued).
const TOKEN_REQUEST_TIMEOUT_MS = 2500

function openPendingDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('indexedDB unavailable'))
      return
    }
    const request = indexedDB.open('bayan-library', SW_DB_VERSION)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(PENDING_STORE)) {
        request.result.createObjectStore(PENDING_STORE, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function idbRequestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function getAllPending() {
  const db = await openPendingDb()
  return idbRequestToPromise(db.transaction(PENDING_STORE).objectStore(PENDING_STORE).getAll())
    .then((records) => { db.close(); return records })
}

async function deletePending(id) {
  const db = await openPendingDb()
  return idbRequestToPromise(
    db.transaction(PENDING_STORE, 'readwrite').objectStore(PENDING_STORE).delete(id),
  ).then(() => db.close())
}

// R13: persist a refreshed record (fresh short-lived token + its exp) so a
// later closed-tab replay can authenticate without asking the main thread again.
async function writePending(record) {
  const db = await openPendingDb()
  return idbRequestToPromise(
    db.transaction(PENDING_STORE, 'readwrite').objectStore(PENDING_STORE).put(record),
  ).then(() => db.close())
}

// Decode the JWT `exp` (epoch seconds). Returns null for anything that is not
// a decodable JWT — the caller then falls back to the stored expires-at stamp.
function decodeJwtExp(token) {
  try {
    const part = String(token).split('.')[1]
    if (!part) return null
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')))
    return typeof json.exp === 'number' ? json.exp : null
  } catch {
    return null
  }
}

// True when the record's credential is provably past its expiry. Records staged
// before R13 (no expires-at stamp, undecodable token) are treated as usable so
// legacy queued entries are not silently dropped.
function tokenExpired(record, nowSec) {
  if (!record.accessToken) return true
  const exp = record.accessTokenExpiresAt != null
    ? Number(record.accessTokenExpiresAt)
    : decodeJwtExp(record.accessToken)
  return exp == null ? false : exp <= nowSec
}

// Ask a controlled window client (the main thread, which owns the /auth/refresh
// flow) for a fresh bearer token. Resolves null when nobody answers in time.
function requestFreshTokenFromClients() {
  return self.clients.matchAll({ type: 'window', includeUncontrolled: false }).then((clients) => {
    if (!clients.length) return null
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        self.removeEventListener('message', onResponse)
        resolve(null)
      }, TOKEN_REQUEST_TIMEOUT_MS)
      const onResponse = (event) => {
        const { data } = event
        if (!data || data.type !== 'bayan-token-response') return
        clearTimeout(timer)
        self.removeEventListener('message', onResponse)
        resolve(typeof data.token === 'string' && data.token ? data.token : null)
      }
      self.addEventListener('message', onResponse)
      for (const client of clients) {
        client.postMessage({ type: 'bayan-token-request' })
      }
    })
  })
}

// Replays every queued progress record against the API. Records that return
// 2xx are dropped; anything else (401 stale token, network error) stays queued
// for the next sync event or in-page replay with a fresh token.
//
// R13: the stored access token is short-lived (15-minute JWT). A replay uses it
// only while it is provably unexpired; once expired it asks the main thread for
// a fresh token instead of sending an expired bearer — and if no tab can answer
// (closed / logged out) the record is simply kept for a later attempt.
async function replayReadingProgress() {
  const records = await getAllPending().catch(() => [])
  for (const record of records) {
    const apiBase = record.apiBase && /^https?:\/\//i.test(record.apiBase)
      ? record.apiBase.replace(/\/+$/, '') : null
    if (!apiBase || !record.id) {
      await deletePending(record.id).catch(() => {})
      continue
    }
    const nowSec = Math.floor(Date.now() / 1000)
    let token = null
    if (record.accessToken && !tokenExpired(record, nowSec)) {
      token = record.accessToken
    } else {
      token = await requestFreshTokenFromClients().catch(() => null)
      if (token) {
        record.accessToken = token
        const exp = decodeJwtExp(token)
        if (exp != null) record.accessTokenExpiresAt = exp
        await writePending(record).catch(() => {})
      }
    }
    if (!token) continue
    const headers = {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + token,
    }
    try {
      const response = await fetch(
        apiBase + '/users/me/reading-progress/' + encodeURIComponent(String(record.id)),
        {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            page: record.page,
            total_pages: record.total_pages ?? undefined,
            percent: record.percent ?? undefined,
          }),
        },
      )
      if (response.ok) {
        await deletePending(record.id).catch(() => {})
      }
    } catch {
      // offline still — keep queued
    }
  }
}

self.addEventListener('sync', (event) => {
  if (event.tag === PROGRESS_SYNC_TAG) {
    event.waitUntil(replayReadingProgress())
  }
})

function isApiRequest(url) {
  return url.pathname.startsWith('/api/')
}

function isNavigation(request) {
  return request.mode === 'navigate'
}

function isStaticAsset(url) {
  const { pathname } = url
  return /\.(css|js|mjs|json|woff2?|ttf|eot|png|jpg|jpeg|gif|svg|ico|webp|avif)$/i.test(pathname) ||
    pathname.startsWith('/_next/')
}

// Short stable hash so the auth header never lands in a cache key verbatim.
function hashString(str) {
  let h = 5381
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) | 0
  }
  return (h >>> 0).toString(36)
}

// Per-user cache key for API responses: the full URL plus a hash of the
// Authorization credential. With no credential the scope is 'anon'. This is
// what guarantees user A's cached data is never served to user B.
function apiCacheKey(request) {
  const url = new URL(request.url)
  const auth = request.headers.get('Authorization')
  const scope = auth ? hashString(auth) : 'anon'
  return url.origin + url.pathname + url.search + '|u=' + scope
}

async function cacheFirst(cacheName, request) {
  const cached = await caches.match(request)
  if (cached) return cached
  try {
    const response = await fetch(request)
    if (response.ok) {
      const copy = response.clone()
      caches.open(cacheName).then((c) => c.put(request, copy))
    }
    return response
  } catch {
    return caches.match('/offline.html')
  }
}

async function staleWhileRevalidate(cacheName, request) {
  const cached = await caches.match(request)
  const network = fetch(request)
    .then((response) => {
      if (response.ok) {
        const copy = response.clone()
        caches.open(cacheName).then((c) => c.put(request, copy))
      }
      return response
    })
    .catch(() => cached)
  return cached || network
}

async function networkFirstNav(request) {
  try {
    const response = await fetch(request)
    if (response.ok) {
      const copy = response.clone()
      caches.open(NAV_CACHE).then((c) => c.put(request, copy))
    }
    return response
  } catch {
    const cached = await caches.match(request)
    if (cached) return cached
    return caches.match('/offline.html')
  }
}

// H-4: API responses use network-first with a per-user cache key — never stale
// stale-while-revalidate, never shared across users.
async function networkFirstApi(request) {
  const key = apiCacheKey(request)
  try {
    const response = await fetch(request)
    if (response.ok) {
      const copy = response.clone()
      caches.open(API_CACHE).then((c) => c.put(key, copy))
    }
    return response
  } catch {
    const cached = await caches.match(key)
    if (cached) return cached
    // Last resort: an explicit offline book-metadata record (CACHE_BOOK /
    // CACHE_BOOKS), keyed by URL alone.
    const offlineRecord = await caches.match(request)
    if (offlineRecord) return offlineRecord
    return new Response(JSON.stringify({ error: 'offline' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}

// FP-2.1 (P0): CACHE_BOOK / CACHE_BOOKS store book metadata so the offline
// library/discover surfaces can render covers + titles. Keys MUST be ABSOLUTE
// — matching the authority the API responses actually arrive on — because the
// deployed API is cross-origin and caches.match()/staleWhileRevalidate key by
// full URL. The client sends its API base (NEXT_PUBLIC_API_BASE_URL) so the SW
// builds the same key as the real GET /api/v1/books/{id} request. A client may
// also pass an explicit `url` for a single book (exact-match cache key).
function cacheBookRecord(cache, book, baseUrl, explicitUrl) {
  const id = book.id || book.book_id
  if (!id) return
  let key = ''
  if (explicitUrl && /^https?:\/\//i.test(explicitUrl)) {
    key = explicitUrl
  } else if (baseUrl && /^https?:\/\//i.test(baseUrl)) {
    key = baseUrl.replace(/\/+$/, '') + '/books/' + id
  } else {
    key = '/api/v1/books/' + id
  }
  cache.put(
    key,
    new Response(JSON.stringify(book), {
      headers: { 'Content-Type': 'application/json', 'X-Cached-At': Date.now().toString() },
    }),
  )
}

self.addEventListener('message', (event) => {
  const { data } = event
  if (!data) return
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting()
    return
  }
  if (data.type === 'CACHE_BOOK' && data.book) {
    const id = data.book.id || data.book.book_id
    if (!id) return
    caches.open(API_CACHE).then((c) => cacheBookRecord(c, data.book, data.baseUrl, data.url))
    return
  }
  if (data.type === 'CACHE_BOOKS' && Array.isArray(data.books)) {
    caches.open(API_CACHE).then((c) => {
      data.books.forEach((book) => cacheBookRecord(c, book, data.baseUrl, data.url))
    })
  }
})

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k !== API_CACHE && k !== NAV_CACHE)
          .map((k) => caches.delete(k)),
      ),
    ).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  if (isNavigation(request)) {
    event.respondWith(networkFirstNav(request))
    return
  }

  if (isApiRequest(url)) {
    event.respondWith(networkFirstApi(request))
    return
  }

  if (isStaticAsset(url)) {
    event.respondWith(staleWhileRevalidate(STATIC_CACHE, request))
    return
  }

  event.respondWith(cacheFirst(STATIC_CACHE, request))
})

// ---- Push notifications (Stage 5.4) --------------------------------------
// The backend delivers a JSON payload: { title, body, payload?, url? } where
// `url` is an app route to open when the notification is clicked.
self.addEventListener('push', (event) => {
  if (!event.data) return
  let payload
  try {
    payload = event.data.json()
  } catch {
    payload = { title: 'Bayan' }
  }
  const title = payload.title || 'Bayan'
  const options = {
    body: payload.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: { url: typeof payload.url === 'string' ? payload.url : '/notifications' },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  const target = event.notification.data && event.notification.data.url ? event.notification.data.url : '/notifications'
  event.notification.close()
  const base = self.location.origin
  const fullUrl = /^https?:\/\//i.test(target) ? target : base + target
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        try {
          if ('focus' in client && client.url.startsWith(base)) {
            client.navigate(fullUrl).then(() => client.focus()).catch(() => {})
            return
          }
        } catch {
          // fall through to open a new window
        }
      }
      return self.clients.openWindow(fullUrl)
    }),
  )
})