#!/usr/bin/env node
/**
 * phase5-seed.mjs — disposable local seed data for the Phase 5 e2e suite.
 *
 * Phase 5 verifies six surfaces (library, requests, recommendations, reviews,
 * vocabulary, publish) against the LOCAL stack. Several of them have no public
 * "create a book" endpoint reachable from a test account, and the catalogue
 * tables are tenant-scoped, so the catalogue half of the fixture is written
 * straight to Postgres with the same `psql` the repo's infra compose already
 * uses. Everything user-scoped (saved books, collections, requests, reviews)
 * goes through the real HTTP API so the suite exercises the same paths a user
 * does.
 *
 * Idempotent: re-running resets the Phase 5 rows to their declared state. It
 * never touches non-"Phase5" rows.
 *
 * Usage (from the frontend repo root, with §2 of the master plan up):
 *   node tests/e2e/seed/phase5-seed.mjs
 *
 * Overrides:
 *   API_BASE      default http://localhost:8000/api/v1
 *   E2E_EMAIL     default test-user@example.com
 *   E2E_PASSWORD  default TestPassword123!
 *   PG_CONTAINER  default bayan-local-postgres
 *   PG_DB         default bayan
 *   STORAGE_DIR   default ../Bayan-backend-main/Bayan-backend-main/data/storage
 *
 * Prints a JSON summary on stdout. No secrets are printed.
 */
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const API_BASE = process.env.API_BASE || 'http://localhost:8000/api/v1'
const E2E_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const E2E_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'
const PG_CONTAINER = process.env.PG_CONTAINER || 'bayan-local-postgres'
const PG_DB = process.env.PG_DB || 'bayan'

// Anchored to this file, not the caller's cwd, so the script behaves the same
// whether it is run from the repo root or from tests/e2e/. The backend's
// LocalStorageAdapter is wired to ./data/storage relative to the BACKEND
// working directory (infrastructure/bootstrap_core.py: STORAGE_PATH default).
const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const STORAGE_DIR =
  process.env.STORAGE_DIR ||
  resolve(SCRIPT_DIR, '../../../../../Bayan-backend-main/Bayan-backend-main/data/storage')

// ── The catalogue fixture ─────────────────────────────────────────────────────
//
// Titles are the contract: phase5-content-surfaces.spec.ts asserts on them
// verbatim. `downloadable` books get a real local:// file so the download /
// offline-storage path has bytes to work with; every book gets a book_contents
// row so GET /books/{id}/content answers 200 and the reader treats it as ready.
//
// The Phase 5 block pins the first five ids numerically (`/book/2` for the
// download test, `/book/5` for the review form, book 6 for the helpful target,
// `/requests?bookId=7` for the prefill), so the id order is load-bearing.
//
// Per-book content shapes. `count`/`pageSize` set the paragraph count and the
// page a paragraph lands on; `chapters` are the TOC entries; `text` builds the
// paragraph body. Phase 4's reader spec asserts the chapter titles verbatim and
// that paragraph 0 reads "الفقرة 0", so its shape is declared, not defaulted.
const READER_CONTENT = {
  count: 24,
  pageSize: 8,
  chapters: [
    { title: 'الفصل الأول', start_index: 0 },
    { title: 'الفصل الثاني', start_index: 8 },
    { title: 'الفصل الثالث', start_index: 16 },
  ],
  text: (i) => `الفقرة ${i} من كتاب القراءة التجريبي.`,
}

// The no-windowing path: fewer paragraphs than the reader's windowing
// threshold, so the reader must render the whole book in one pass.
const SHORT_CONTENT = {
  count: 3,
  pageSize: 3,
  chapters: [{ title: 'الفصل الوحيد', start_index: 0 }],
  text: (i) => `فقرة قصيرة ${i}.`,
}

const BOOKS = [
  // Phase 4 reader fixture. Lives here because this is the only seed that
  // creates catalogue rows directly; reader.spec.ts needs a book with real
  // chapter boundaries and a paragraph count that exercises windowing.
  // id 1 is unused by the Phase 5 block below (it starts at 2).
  { id: 1, title: 'Phase4 Reader Book', author: 'Phase4 Seed Author', content: READER_CONTENT },
  // Phase 4's "short book" (the no-windowing path). It was id 2 once, which the
  // Phase 5 download fixture also claimed — two phases, one id, so the later
  // seed silently overwrote the earlier one's title and the reader spec could
  // never pass against a freshly seeded database. Parked on a free id and
  // SHORT_BOOK_ID in reader.spec.ts was repointed here.
  { id: 14, title: 'Phase4 Short Book', author: 'Phase4 Seed Author', content: SHORT_CONTENT },
  // `category` pins a leaf category id (10-14 are the seeded children of 1).
  // Without it every book lands with category_id NULL, so GET /books/search
  // with a category_id filter returns an empty page, every category tile reports
  // book_count 0, and category mode on /explore?category= can never render a
  // card — the filter surfaces have nothing to filter.
  { id: 2, title: 'Phase5 Library Book Alpha', author: 'Phase5 Seed Author', downloadable: true, category: 11 },
  { id: 3, title: 'Phase5 Library Book Bravo', author: 'Phase5 Seed Author', category: 12 },
  { id: 4, title: 'Phase5 Library Book Charlie', author: 'Phase5 Seed Author', category: 13 },
  { id: 5, title: 'Phase5 Review Form Book', author: 'Phase5 Seed Author', category: 10 },
  { id: 6, title: 'Phase5 Helpful Target Book', author: 'Phase5 Seed Author', category: 14 },
  { id: 7, title: 'Phase5 Prefill Book', author: 'Phase5 Seed Author', category: 11 },
  { id: 8, title: 'Phase5 Library Book Delta', author: 'Phase5 Seed Author', category: 12 },
  { id: 9, title: 'Phase5 Vocab Source Book', author: 'Phase5 Seed Author', downloadable: true, category: 13 },
  { id: 10, title: 'Phase5 Review Book H', author: 'Phase5 Seed Author', downloadable: true, category: 10 },
  { id: 11, title: 'Phase5 Library Book Echo', author: 'Phase5 Seed Author', category: 14 },
  { id: 12, title: 'Phase5 Reviews Feed Book', author: 'Phase5 Seed Author', category: 11 },
  { id: 13, title: 'Phase5 Library Book Foxtrot', author: 'Phase5 Seed Author', category: 12 },
]

/** Titles the /library shelf must show. Delta/Echo are toggled by their tests. */
const SAVED_TITLES = [
  'Phase5 Library Book Alpha',
  'Phase5 Library Book Bravo',
  'Phase5 Library Book Charlie',
  'Phase5 Review Form Book',
  'Phase5 Helpful Target Book',
  'Phase5 Prefill Book',
  'Phase5 Library Book Delta',
  'Phase5 Vocab Source Book',
  'Phase5 Review Book H',
  'Phase5 Library Book Echo',
  'Phase5 Library Book Foxtrot',
]

const COLLECTION = {
  name: 'Phase5 Collection',
  description: 'Seeded by phase5-seed.mjs for the Phase 5 library e2e run.',
  // Members must line up with `toContainText('books')` in the collection card and
  // give the add-to-collection test a real contrast target.
  titles: ['Phase5 Library Book Alpha', 'Phase5 Library Book Bravo', 'Phase5 Vocab Source Book'],
}

/**
 * Reviews the /reviews feed needs. The spec asserts every card names a
 * non-empty author and links to one real book, and that the account can delete
 * its own review (the `delete-review-arm` control only renders on your own).
 *
 * DELIBERATELY absent: "Phase5 Helpful Target Book". A review is one-per-user-
 * per-book (uq_user_book_review) and a helpful mark is one-shot with no unmark
 * endpoint, so the helpful test creates its own review on that book and deletes
 * it again. Seeding one there made its own POST /reviews answer 409 for the
 * whole run — the fixture was fighting the assertion it was meant to support.
 */
const REVIEWS = [
  { bookTitle: 'Phase5 Reviews Feed Book', rating: 5, text: 'Phase5 seeded review — an excellent, dense read.' },
  { bookTitle: 'Phase5 Review Form Book', rating: 4, text: 'Phase5 seeded review — solid, with a few slow chapters.' },
  { bookTitle: 'Phase5 Vocab Source Book', rating: 3, text: 'Phase5 seeded review — useful as a language reference.' },
  { bookTitle: 'Phase5 Library Book Alpha', rating: 5, text: 'Phase5 seeded review — the Phase 5 shelf anchor.' },
]

/** Minimal but structurally valid PDF — the storage adapter checks the magic. */
const PDF_BYTES = Buffer.from(
  [
    '%PDF-1.4',
    '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
    '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj',
    'trailer<</Root 1 0 R>>',
    '%%EOF',
    '',
  ].join('\n'),
  'utf-8',
)

// ── Postgres access ──────────────────────────────────────────────────────────

function psql(sql) {
  return execFileSync(
    'docker',
    [
      'exec',
      '-i',
      PG_CONTAINER,
      'psql',
      '-U',
      'postgres',
      '-d',
      PG_DB,
      '-v',
      'ON_ERROR_STOP=1',
      '-t',
      '-A',
      '-F',
      '\t',
      '-c',
      sql,
    ],
    { encoding: 'utf-8' },
  ).trim()
}

function assertPg(what) {
  try {
    return psql('select 1;')
  } catch (err) {
    throw new Error(
      `cannot reach Postgres in container "${PG_CONTAINER}" (${what}). ` +
        `Start the §2 stack first: docker compose -f docker-compose.infra.yml up -d\n${err.message}`,
    )
  }
}

// ── HTTP access ──────────────────────────────────────────────────────────────

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  let json
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  return { ok: res.ok, status: res.status, body: json, text }
}

/**
 * True when the login response actually carries a usable session.
 *
 * Deliberately NOT `res.ok`: POST /auth/login answers a *neutral HTTP 200*
 * body (`{requires_2fa:false, challenge_token:""}`) for bad credentials so an
 * attacker cannot enumerate accounts (backend F-001 / 5.6.2). Status alone
 * therefore says nothing about whether the login worked — only the presence of
 * a non-empty access_token does. Trusting `res.ok` here meant a clean-database
 * first run skipped registration and then seeded `tenant_id = 'undefined'`,
 * which the book_contents FK rejected. Mirrors toAuthTokens() in
 * tests/e2e/helpers.ts.
 */
function hasSession(res) {
  return Boolean(res.ok && typeof res.body?.access_token === 'string' && res.body.access_token !== '')
}

function session(res) {
  return { token: res.body.access_token, userId: res.body.user_id, tenantId: res.body.tenant_id }
}

async function login() {
  let res = await api('/auth/login', {
    method: 'POST',
    body: { email: E2E_EMAIL, password: E2E_PASSWORD },
  })
  if (hasSession(res)) return session(res)

  // First run on a clean database (or a stale/neutral body): register the
  // disposable account, then log in.
  const created = await api('/auth/register', {
    method: 'POST',
    body: { email: E2E_EMAIL, password: E2E_PASSWORD, full_name: 'Phase5 Seed User' },
  })
  if (!created.ok && created.status !== 409) {
    throw new Error(
      `could not obtain a session for ${E2E_EMAIL}: login ${res.status} ${res.text} / register ${created.status} ${created.text}`,
    )
  }
  res = await api('/auth/login', {
    method: 'POST',
    body: { email: E2E_EMAIL, password: E2E_PASSWORD },
  })
  if (!hasSession(res)) throw new Error(`login after register failed: ${res.status} ${res.text}`)
  return session(res)
}

// ── Seed steps ───────────────────────────────────────────────────────────────

const esc = (s) => String(s).replace(/'/g, "''")

/**
 * Write the catalogue. `local://` handles point at real files on the backend's
 * storage volume, written in the same `local://<hex>.<ext>` shape
 * LocalStorageAdapter.save_file produces.
 */
function seedBooks(tenantId) {
  const files = []
  const stmts = []

  for (const book of BOOKS) {
    let fileUrl = null
    let fileSize = null
    let fileHash = null
    if (book.downloadable) {
      const hex = `phase5seed${String(book.id).padStart(4, '0')}`.repeat(2).slice(0, 32)
      const rel = `${hex}.pdf`
      writeFileSync(join(STORAGE_DIR, rel), PDF_BYTES)
      files.push(rel)
      fileUrl = `local://${rel}`
      fileSize = (PDF_BYTES.length / (1024 * 1024)).toFixed(4)
      fileHash = `phase5hash${String(book.id).padStart(24, '0')}`
    }
    stmts.push(`
      insert into books (id, title, author, description, file_url, file_id, file_unique_id,
                         file_size, tags, book_hash, views, downloads, pub_year,
                         average_rating, review_count, access_type, provenance_source, tenant_id,
                         category_id)
      values (${book.id}, '${esc(book.title)}', '${esc(book.author)}',
              'Disposable Phase 5 e2e fixture book.',
              ${fileUrl ? `'${esc(fileUrl)}'` : 'null'},
              ${fileUrl ? `'${esc(fileUrl)}'` : 'null'},
              ${fileUrl ? `'${esc(fileUrl)}'` : 'null'},
              ${fileSize ?? 'null'},
              'phase5,e2e',
              ${fileHash ? `'${esc(fileHash)}'` : 'null'},
              10, 0, 2024, 0, 0, 'open', 'phase5-e2e-seed', '${esc(tenantId)}',
              ${book.category ?? 'null'})
      on conflict (id) do update set
        title = excluded.title, author = excluded.author, file_url = excluded.file_url,
        file_id = excluded.file_id, file_unique_id = excluded.file_unique_id,
        file_size = excluded.file_size, book_hash = excluded.book_hash,
        tenant_id = excluded.tenant_id, provenance_source = excluded.provenance_source,
        category_id = excluded.category_id;
    `)
  }

  // A book_contents row is what makes GET /books/{id}/content answer 200, i.e.
  // what the reader/download UI treats as "ready".
  for (const book of BOOKS) {
    const shape = book.content ?? {
      count: 12,
      pageSize: 4,
      chapters: [
        { title: 'Chapter 1', start_index: 0 },
        { title: 'Chapter 2', start_index: 6 },
      ],
      text: (i) => `Phase5 fixture paragraph ${i + 1} of ${book.title}.`,
    }
    const paragraphs = JSON.stringify(
      Array.from({ length: shape.count }, (_, i) => ({
        index: i,
        text: shape.text(i, book),
        page: Math.floor(i / shape.pageSize) + 1,
      })),
    )
    const chapters = esc(JSON.stringify(shape.chapters))
    stmts.push(`
      insert into book_contents (book_id, paragraphs, total_paragraphs, chapters, extracted_at, tenant_id)
      values (${book.id}, '${esc(paragraphs)}'::json, ${shape.count},
              '${chapters}'::json,
              now(), '${esc(tenantId)}')
      on conflict (book_id) do update set
        paragraphs = excluded.paragraphs, total_paragraphs = excluded.total_paragraphs,
        chapters = excluded.chapters, extracted_at = excluded.extracted_at, tenant_id = excluded.tenant_id;
    `)
  }

  // The id sequence must not hand out a colliding id later.
  stmts.push(`
    select setval(pg_get_serial_sequence('books', 'id'),
                  greatest((select coalesce(max(id), 1) from books), 1));
  `)

  psql('begin;\n' + stmts.join('\n') + '\ncommit;')
  return files
}

async function seedUserData(token) {
  const summary = { saved: 0, collection: null, reviews: 0, requests: 0 }

  // ── saved books ──────────────────────────────────────────────────────────
  const current = await api('/users/me/saved-books', { token })
  const existing = Array.isArray(current.body) ? current.body : current.body?.books ?? []
  const existingIds = new Set(existing.map((b) => String(b.id)))
  for (const title of SAVED_TITLES) {
    const book = BOOKS.find((b) => b.title === title)
    if (!book || existingIds.has(String(book.id))) continue
    const res = await api(`/users/me/saved-books/${book.id}`, { method: 'POST', token })
    if (res.ok || res.status === 409) summary.saved += 1
    else throw new Error(`saving "${title}" failed: ${res.status} ${res.text}`)
  }

  // ── one collection with real members ─────────────────────────────────────
  const cols = await api('/users/me/collections', { token })
  const colList = Array.isArray(cols.body) ? cols.body : cols.body?.collections ?? []
  let collection = colList.find((c) => c.name === COLLECTION.name)
  if (!collection) {
    const created = await api('/users/me/collections', {
      method: 'POST',
      token,
      body: { name: COLLECTION.name, description: COLLECTION.description },
    })
    if (!created.ok) throw new Error(`creating the collection failed: ${created.status} ${created.text}`)
    collection = created.body
  }
  for (const title of COLLECTION.titles) {
    const book = BOOKS.find((b) => b.title === title)
    if (!book) continue
    const res = await api(`/users/me/collections/${collection.id}/books`, {
      method: 'POST',
      token,
      body: { book_id: book.id },
    })
    if (!res.ok && res.status !== 409) {
      throw new Error(`adding "${title}" to the collection failed: ${res.status} ${res.text}`)
    }
  }
  summary.collection = { id: collection.id, name: collection.name, members: COLLECTION.titles.length }

  // ── reviews on the account's own books ──────────────────────────────────
  // uq_user_book_review makes these one-per-book, so a re-run is a no-op. The
  // review-form test cleans up its own row on /book/5 before posting.
  for (const review of REVIEWS) {
    const book = BOOKS.find((b) => b.title === review.bookTitle)
    if (!book) continue
    const res = await api('/reviews', {
      method: 'POST',
      token,
      body: { book_id: book.id, rating: review.rating, text: review.text },
    })
    if (res.ok) summary.reviews += 1
    else if (res.status !== 409) {
      throw new Error(
        `seeding the review for "${review.bookTitle}" failed: ${res.status} ${res.text}`,
      )
    }
  }

  // ── one pending request so /requests is never empty ─────────────────────
  // ensureActiveRequest() in helpers.ts rebuilds this per test; this is only
  // here so a bare page visit has something to render.
  const requests = await api('/requests', { token })
  const reqList = requests.body?.requests ?? []
  if (!reqList.some((r) => String(r.title).startsWith('Phase5'))) {
    const res = await api('/requests', {
      method: 'POST',
      token,
      body: {
        title: 'Phase5 Requested Book L',
        author: 'Phase5 Seed Author',
        notes: 'Seeded by phase5-seed.mjs so the active list is non-empty.',
      },
    })
    if (!res.ok) throw new Error(`seeding the request failed: ${res.status} ${res.text}`)
    summary.requests += 1
  }

  return summary
}

// ── Entry point ──────────────────────────────────────────────────────────────

/**
 * Provision the admin account the Phase 7 console specs expect.
 *
 * phase7-a11y.spec.ts documents that its account must hold the super_admin role
 * and skips itself when none is configured, but nothing ever created that
 * account or granted the role. On a database where `e2e-admin@example.com`
 * happened to exist from an earlier run the tests did NOT skip — they logged in
 * successfully, were not redirected, and then failed on a missing tablist,
 * because /admin correctly refuses an account with no roles. That is a
 * provisioning gap in the harness, not an authorization defect, so fix it here
 * rather than by weakening the admin route.
 *
 * Registration is attempted first (it may already exist, in which case the 409 is
 * fine); the role is then granted straight through psql, the same way the rest of
 * this seed reaches into the database.
 */
async function seedAdmin() {
  const email = process.env.E2E_ADMIN_EMAIL || 'e2e-admin@example.com'
  const password = process.env.E2E_ADMIN_PASSWORD || 'TestPassword123!'

  // api() resolves with { ok, status } rather than throwing, so a 409 for an
  // already-registered address is simply ignored here — expected after the first
  // run. The tenant name is unique per call for the same slug-retry reason as
  // helpers.registerUser.
  await api('/auth/register', {
    method: 'POST',
    body: {
      email,
      password,
      name: 'E2E Admin',
      tenant_name: `e2e-admin-${Date.now().toString(36)}`,
    },
  })

  const granted = psql(`
    insert into user_roles (user_id, role_id, tenant_id, updated_at)
    select a.id, r.id, a.tenant_id, now()
    from user_accounts a
    join roles r on lower(r.name) = 'super admin'
    where lower(a.email) = lower('${esc(email)}')
    on conflict do nothing;
    select count(*)
    from user_roles ur
    join user_accounts a on a.id = ur.user_id
    join roles r on r.id = ur.role_id
    where lower(a.email) = lower('${esc(email)}') and lower(r.name) = 'super admin';
  `)
  const rows = Number(granted.split('\n').pop() || '0')
  return { email, super_admin: rows > 0 }
}

async function main() {
  assertPg('preflight')

  const health = await fetch(`${API_BASE.replace(/\/api\/v1$/, '')}/health`).then((r) => r.status)
  if (health !== 200) {
    throw new Error(`backend /health answered ${health} — start the §2 stack before seeding`)
  }

  const session = await login()
  const files = seedBooks(session.tenantId)
  const user = await seedUserData(session.token)
  const admin = await seedAdmin()

  const bookRows = psql(
    `select count(*) from books where provenance_source = 'phase5-e2e-seed' and tenant_id = '${esc(session.tenantId)}';`,
  )
  const contentRows = psql(
    `select count(*) from book_contents where tenant_id = '${esc(session.tenantId)}';`,
  )

  console.log(
    JSON.stringify(
      {
        ok: true,
        api_base: API_BASE,
        account: E2E_EMAIL,
        tenant_id: session.tenantId,
        books: { declared: BOOKS.length, in_db: Number(bookRows), contents: Number(contentRows) },
        admin,
        storage_files: files.length,
        ...user,
      },
      null,
      2,
    ),
  )
}

main().catch((err) => {
  console.error(`[phase5-seed] FAILED: ${err.message}`)
  process.exit(1)
})
