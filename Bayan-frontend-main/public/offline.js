/* Bayan Library — offline page runtime.
   Loaded by public/offline.html as an external same-origin script so the
   strict nonce CSP (middleware.ts) can allow it via script-src 'self'. An
   inline <script> in the static shell would need a source hash, and CSP source
   hashes are invalid when the base64 digest contains '+' or '/' (Chromium), so
   static-shell JavaScript must live in an external file. Inline on* handlers
   are likewise blocked (script-src-attr falls back to script-src, which has no
   'unsafe-inline') — all clicks go through the delegated listener below.
*/

const DB_NAME = 'bayan-library'
// D12: this page shares the 'bayan-library' IndexedDB with the main app
// (lib/db/indexed-db.ts) and the service worker (public/sw.js), both of which
// currently open it at v3. Never pin a hardcoded version here: requesting a
// version below the existing one throws VersionError and silently blanks every
// store. Open whatever version already exists and read only the stores that are
// present. (See tests/contracts/sw-db-version.test.ts for the SW lockstep.)
const DB_VERSION = undefined
const POSITION_KEY_PREFIX = 'bayan_reader_position_'

const texts = {
  ar: {
    title: 'مكتبتك المتاحة بدون اتصال',
    subtitle: 'البيانات من الجلسات السابقة — متاحة للتصفح الآن',
    offlineBadge: 'غير متصل',
    savedBooks: 'الكتب المحفوظة',
    recentBooks: 'مُشاهَد مؤخراً',
    continueReading: 'متابعة القراءة',
    continueLabel: 'آخر قراءة',
    page: 'صفحة',
    noBooks: {
      title: 'لا يوجد محتوى مخزّن',
      desc: 'زر الكتب أثناء الاتصال بالإنترنت لتتوفر لك دون اتصال لاحقاً. الكتب التي تفتحها وتحمّلها تصبح متاحة حتى بدون إنترنت.',
    },
    retry: 'إعادة المحاولة',
    home: 'الرئيسية',
    library: 'مكتبتي',
    noBooksInStore: 'لا توجد كتب مخزّنة بعد',
    loading: 'جاري تحميل المحتوى المحفوظ...',
    toggle: 'English',
    viewGrid: 'شبكة',
    viewList: 'قائمة',
  },
  en: {
    title: 'Your Offline Library',
    subtitle: 'Data from previous sessions — available to browse now',
    offlineBadge: 'Offline',
    savedBooks: 'Saved Books',
    recentBooks: 'Recently Viewed',
    continueReading: 'Continue Reading',
    continueLabel: 'Last read',
    page: 'Page',
    noBooks: {
      title: 'No Cached Content',
      desc: 'Browse books while online to make them available offline later. Books you open and download become available even without internet.',
    },
    retry: 'Retry',
    home: 'Home',
    library: 'My Library',
    noBooksInStore: 'No saved books yet',
    loading: 'Loading cached content...',
    toggle: 'العربية',
    viewGrid: 'Grid',
    viewList: 'List',
  },
}

let lang = 'ar'
const currentView = 'grid'
let booksData = []
let lastReadData = null

const toggleBtn = document.getElementById('langToggle')

function t(path) {
  const keys = path.split('.')
  let val = texts[lang]
  for (const k of keys) val = val?.[k]
  return val ?? path
}

function escapeHtml(str) {
  if (!str) return ''
  const div = document.createElement('div')
  div.textContent = str
  return div.innerHTML
}

function setLang(l) {
  lang = l
  toggleBtn.textContent = t('toggle')
  document.documentElement.lang = l
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'
  document.body.style.direction = l === 'ar' ? 'rtl' : 'ltr'
  render()
}

toggleBtn.addEventListener('click', () => setLang(lang === 'ar' ? 'en' : 'ar'))

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      for (const name of ['savedBooks', 'collections', 'collectionBooks', 'recentBooks', 'downloadedBooks']) {
        if (!db.objectStoreNames.contains(name)) {
          const os = db.createObjectStore(name, { keyPath: 'id' })
          if (name === 'collectionBooks') os.createIndex('collectionId', 'collectionId', { unique: false })
        }
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function getAllFromStore(storeName) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    if (!db.objectStoreNames.contains(storeName)) {
      db.close()
      resolve([])
      return
    }
    const tx = db.transaction(storeName, 'readonly')
    const request = tx.objectStore(storeName).getAll()
    request.onsuccess = () => { db.close(); resolve(request.result || []) }
    request.onerror = () => { db.close(); reject(request.error) }
  }))
}

async function findApiCacheName() {
  const names = await caches.keys()
  return names.find((n) => n.endsWith('-api')) || null
}

async function getCachedApiBooks() {
  try {
    const apiCacheName = await findApiCacheName()
    if (!apiCacheName) return []
    const cache = await caches.open(apiCacheName)
    const exploreReq = '/api/explore/'
    const exploreRes = await cache.match(exploreReq)
    const books = []
    if (exploreRes) {
      const data = await exploreRes.json()
      const collect = (arr) => {
        if (Array.isArray(arr)) arr.forEach((b) => { if (b?.id && !books.some((x) => x.id === b.id)) books.push(b) })
      }
      collect(data.trendingRow?.books)
      collect(data.newArrivalsRow?.books)
      collect(data.personalizedRow?.books)
      if (data.genres) Object.values(data.genres).forEach((g) => collect(g.books))
    }
    const searchKeys = await cache.keys()
    for (const key of searchKeys) {
      if (key.url.includes('/api/') && (key.url.includes('/books/search') || key.url.includes('/books/') || key.url.includes('/v1/books/'))) {
        try {
          const res = await cache.match(key)
          if (!res) continue
          const data = await res.json()
          if (Array.isArray(data)) {
            data.forEach((b) => { if (b?.id && !books.some((x) => x.id === b.id)) books.push(b) })
          } else if (data?.books && Array.isArray(data.books)) {
            data.books.forEach((b) => { if (b?.id && !books.some((x) => x.id === b.id)) books.push(b) })
          } else if (data?.id) {
            if (!books.some((x) => x.id === data.id)) books.push(data)
          }
        } catch {}
      }
    }
    return books
  } catch { return [] }
}

function bookCardHTML(book, listMode) {
  const cover = book.cover || book.cover_url || ''
  const title = escapeHtml(book.title || '')
  const author = escapeHtml(book.author || '')
  const progress = book.progress ? Math.round(book.progress) : null
  const nav = `/book/${book.id}`
  if (listMode) {
    return `<a href="${nav}" class="book-card list-row" data-nav="${nav}">
      <div class="cover-wrap">${cover ? `<img src="${cover}" alt="" loading="lazy" />` : '<div class="no-cover">📖</div>'}</div>
      <div class="book-info">
        <div class="book-title">${title}</div>
        <div class="book-author">${author}</div>
        ${progress !== null ? `<div class="book-meta"><span class="tag">${progress}%</span></div>` : ''}
      </div>
    </a>`
  }
  return `<a href="${nav}" class="book-card" data-nav="${nav}">
    <div class="cover-wrap">${cover ? `<img src="${cover}" alt="" loading="lazy" />` : '<div class="no-cover">📖</div>'}</div>
    <div class="book-info">
      <div class="book-title">${title}</div>
      <div class="book-author">${author}</div>
      ${progress !== null ? `<div class="book-meta"><span class="tag">${progress}%</span></div>` : ''}
    </div>
  </a>`
}

function navigateTo(path) {
  if (navigator.onLine) { window.location.href = path; return }
  caches.match(path).then((cached) => {
    if (cached) window.location.href = path
    else window.location.href = '/offline.html'
  })
}

function render() {
  const app = document.getElementById('app')

  const hasBooks = booksData.length > 0

  let html = ''
  html += `<div class="header"><span class="badge">📡 ${t('offlineBadge')}</span><h1>${t('title')}</h1><p class="sub">${t('subtitle')}</p></div>`

  if (lastReadData && lastReadData.bookId) {
    const lrBook = booksData.find((b) => String(b.id) === String(lastReadData.bookId))
    if (lrBook) {
      const resumeUrl = '/book/' + lastReadData.bookId
      html += `<div class="section">
        <div class="section-header"><h2>${t('continueReading')}</h2></div>
        <div class="last-read">
          <div class="lr-cover">${lrBook.cover ? `<img src="${lrBook.cover}" alt="" />` : '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:1.5rem">📖</div>'}</div>
          <div class="lr-info">
            <div class="lr-label">${t('continueLabel')}</div>
            <div class="lr-title">${escapeHtml(lrBook.title)}</div>
            <div class="lr-page">${t('page')} ${lastReadData.page || 1}</div>
          </div>
          <a href="${resumeUrl}" class="lr-resume" data-nav="${resumeUrl}">${t('continueReading')}</a>
        </div>
      </div>`
    }
  }

  if (hasBooks) {
    html += `<div class="section">
      <div class="section-header">
        <h2>${t('savedBooks')}</h2>
        <span class="count">${booksData.length}</span>
      </div>
      <div class="book-grid${currentView === 'list' ? ' list' : ''}">
        ${booksData.map((b) => bookCardHTML(b, currentView === 'list')).join('')}
      </div>
    </div>`
  } else {
    html += `<div class="empty-state">
      <div class="icon">📚</div>
      <h2>${t('noBooks.title')}</h2>
      <p>${t('noBooks.desc')}</p>
    </div>`
  }

  html += `<div class="action-row">
    <a href="/" class="btn" data-nav="/">🏠 ${t('home')}</a>
    <a href="/library" class="btn" data-nav="/library">📚 ${t('library')}</a>
    <button class="btn btn-primary" id="retryBtn" type="button">🔄 ${t('retry')}</button>
  </div>`

  app.innerHTML = html
}

function getAllLastReadPositions() {
  const positions = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith(POSITION_KEY_PREFIX)) {
        const bookId = key.slice(POSITION_KEY_PREFIX.length)
        const raw = localStorage.getItem(key)
        if (raw) {
          const data = JSON.parse(raw)
          if (data && typeof data.page === 'number') {
            positions.push({ bookId, page: data.page, timestamp: data.timestamp || 0 })
          }
        }
      }
    }
  } catch {}
  return positions.sort((a, b) => b.timestamp - a.timestamp)
}

async function loadData() {
  const loadingEl = document.getElementById('loadingMsg')
  try {
    const [cachedBooks, savedBooks, recentBooks] = await Promise.all([
      getCachedApiBooks(),
      getAllFromStore('savedBooks').catch(() => []),
      getAllFromStore('recentBooks').catch(() => []),
    ])
    const seen = new Set()
    const merged = []
    const push = (b) => {
      if (b && b.id && !seen.has(b.id)) { seen.add(b.id); merged.push(b) }
    }
    recentBooks.forEach(push)
    savedBooks.forEach(push)
    cachedBooks.forEach(push)
    booksData = merged
    const positions = getAllLastReadPositions()
    lastReadData = positions.length > 0 ? positions[0] : null
  } catch {}
  loadingEl.style.display = 'none'
  render()
}

// CSP-safe clicks: the static shell cannot carry inline on* handlers (the
// strict CSP would block them), so every dynamic control is wired here.
document.addEventListener('click', (event) => {
  const navEl = event.target.closest('[data-nav]')
  if (navEl) {
    event.preventDefault()
    navigateTo(navEl.getAttribute('data-nav'))
    return
  }
  if (event.target.closest('#retryBtn')) {
    location.reload()
  }
})

if ('caches' in self) {
  loadData()
} else {
  document.getElementById('loadingMsg').style.display = 'none'
  render()
}