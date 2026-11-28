// T4: Registry of every frontend behaviour that depends on a backend contract
// still pending confirmation. Each entry records the endpoint(s), the expected
// request/response shape, the governing feature flag (if any), and the current
// verification state.
//
// These contracts are asserted by the tests in `tests/api/*.contract.test.ts`.
// Tests run without a live backend (the shared axios client / fetch are mocked)
// so they guard the *request shape the frontend emits* and will fail loudly if
// the frontend silently changes the URL/method/body. When a real backend is
// available, run the same suite pointed at staging to confirm the response
// shapes match the `expected` notes below.
//
// "blocked-on-backend" contracts cannot be flipped default-on until the backend
// ships the agreed schema; their local fallbacks are intentionally retained.

export type ContractStatus = 'pending' | 'verified' | 'blocked'

export interface ContractEndpoint {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete'
  path: string
  description: string
}

export interface ApiContract {
  id: string
  /** Governing feature flag in lib/feature-flags.ts, if any. */
  featureFlag?: string
  endpoints: ContractEndpoint[]
  status: ContractStatus
  /** Expected request/response shape, or the agreed schema once verified. */
  expected: string
  note?: string
}

export const PENDING_CONTRACTS: ApiContract[] = [
  {
    id: 'HIGHLIGHTS',
    featureFlag: 'HIGHLIGHTS',
    endpoints: [
      { method: 'post', path: '/books/{id}/notes', description: 'Create note carrying a highlight anchor' },
      { method: 'get', path: '/books/{id}/notes', description: 'Read notes incl. optional anchor' },
      { method: 'patch', path: '/books/{id}/notes/{noteId}', description: 'Update note colour / text' },
      { method: 'get', path: '/books/{id}/notes/{noteId}/anchor', description: 'Read a note anchor' },
      { method: 'put', path: '/books/{id}/notes/{noteId}/anchor', description: 'Create/update a note anchor' },
      { method: 'delete', path: '/books/{id}/notes/{noteId}/anchor', description: 'Remove a note anchor' },
    ],
    status: 'verified',
    expected:
      'anchor: { paragraph_index:number, start_offset:number, end_offset:number } (end_offset > start_offset). ' +
      'GET /notes returns per-note optional `anchor`. PATCH /notes/{id} updates { quote?, note?, color? }.',
    note: 'Stage 5.14/5.15: PATCH /books/{id}/notes/{noteId} + anchor CRUD shipped; NOTE_PATCH endpoint verified.',
  },
  {
    id: 'READING_PROGRESS_SYNC',
    featureFlag: 'READING_PROGRESS_SYNC',
    endpoints: [
      { method: 'get', path: '/users/me/reading-progress', description: 'List all reading-progress records' },
      { method: 'get', path: '/users/me/reading-progress/{bookId}', description: 'Single record (404 = none yet)' },
      { method: 'put', path: '/users/me/reading-progress/{bookId}', description: 'Upsert progress' },
    ],
    status: 'pending',
    expected:
      'record: { book_id:string, page:number, total_pages?:number, percent?:number, updated_at:string }. ' +
      'GET list returns { records: record[] } or record[].',
    note: '404 on single GET is a valid "no saved position" signal, not an error (T2.2).',
  },
  {
    id: 'AUTH_REFRESH_COOKIE',
    featureFlag: 'AUTH_REFRESH_COOKIE',
    endpoints: [{ method: 'post', path: '/auth/refresh', description: 'Refresh access token' }],
    status: 'blocked',
    expected:
      'Cookie mode (NEXT_PUBLIC_AUTH_REFRESH_COOKIE=true): POST /auth/refresh with empty body and ' +
      'withCredentials:true; refresh token travels in an httpOnly SameSite=strict cookie — the response ' +
      'MUST NOT echo a refresh_token. Interim mode (default): POST with { refresh_token } and withCredentials:false.',
    note: 'Contract lives entirely on the backend; see tests/api/client.refresh-cookie.test.ts. Frontend never sees the refresh token in cookie mode (H-005).',
  },
  {
    id: 'PRIVACY_PREFERENCES',
    endpoints: [
      { method: 'get', path: '/users/me/preferences', description: 'Read privacy/notification preferences' },
      { method: 'put', path: '/users/me/preferences', description: 'Update preferences' },
    ],
    status: 'verified',
    expected: 'preferences: { [key:string]: boolean | string } (privacy toggles, notification channels, etc.).',
    note: 'Phase 0: confirmed against docs/handoff/openapi.json — GET/PUT /users/me/preferences present; body/response schema is { prefs: { [key:string]: any } }, matching this contract.',
  },
  {
    id: 'AI_BOOK_CONTEXT',
    endpoints: [{ method: 'post', path: '/chat/send', description: 'Stream a chat message' }],
    status: 'pending',
    expected:
      'body: { message:string, history, system_prompt?:string, book?: { id, title, author, cover? } }. ' +
      'system_prompt carries the AI persona/context; book attaches a single book as context.',
    note: 'Phase 0: /chat/send POST is present in docs/handoff/openapi.json (ChatSendIn = { message, conversation_id, history }). The optional system_prompt/book context fields the frontend sends are NOT declared in ChatSendIn — schema mismatch, so stays pending until the backend confirms it accepts them. Book context currently attaches one book; backend may later accept books[] (T3.6).',
  },
  {
    id: 'TWO_FA_STATUS',
    endpoints: [{ method: 'get', path: '/users/me/2fa/status', description: 'Current 2FA enrollment status' }],
    status: 'pending',
    expected: 'status: { enabled:boolean, methods?:string[] }. Absent endpoint degrades to the setup view.',
    note: 'Phase 0: /users/me/2fa/status is STILL NOT in docs/handoff/openapi.json (only /users/me/2fa/setup, /verify, /disable are present). Stays pending until a GET status endpoint ships. Caller falls back to setup view; get2faStatus resolves to { enabled:false } on failure (T4.2). Phase 1.3 removes this error-swallowing fallback once the endpoint is live.',
  },
  {
    id: 'ADMIN_RESTORE_BACKUP',
    featureFlag: 'ADMIN_RESTORE_BACKUP',
    endpoints: [{ method: 'post', path: '/admin/system/backup/restore/{name}', description: 'Restore a system backup' }],
    status: 'verified',
    expected: 'response: { success:boolean, message:string }. UI Restore button is gated behind the flag.',
    note: 'Phase 0: confirmed against docs/handoff/openapi.json — POST /admin/system/backup/restore/{backup_name} is present (response is an open object; exact { success, message } shape still to be confirmed at runtime). Restore button remains gated behind the ADMIN_RESTORE_BACKUP flag (default off); Phase 2.8 flips it on.',
  },
  {
    id: 'BOOK_CONTENT',
    endpoints: [
      { method: 'get', path: '/books/{id}/content', description: 'Read extracted book content (chapters + paragraphs)' },
      {
        method: 'get',
        path: '/books/{id}/content?from={index}&to={index}',
        description: 'Chapter-range read: content scoped to paragraphs from..to (inclusive book-wide indexes)',
      },
    ],
    status: 'pending',
    expected:
      '200 ready: { status:"ready", book_id:number, language:string, ' +
      'chapters:[{ id:string, title:string, start_index:number, paragraph_count:number }], ' +
      'paragraphs:[{ index:number, text:string, page?:number }], total_paragraphs:number, ' +
      'extraction:{ engine:string, quality:string } }. ' +
      '202 extracting: { status:"EXTRACTING", progress_percent:number, eta_seconds:number }. ' +
      'Range read (FP-1.5): GET /books/{id}/content?from={index}&to={index} returns the SAME envelope ' +
      'scoped to that paragraph slice — total_paragraphs equals the slice length, chapters may be ' +
      'omitted, and paragraph `index` values keep their book-wide value so anchors/positions stay stable. ' +
      'The reader also enforces content-integrity guards (FP-1.3): empty/oversized/mojibake ' +
      'paragraphs, dangling truncation, chapter gaps/overlaps and page-sequence violations ' +
      'are rejected as FAILED (reason CONTENT_INVALID) instead of being rendered.',
    note: 'FP-1 canonicalizes the reader on this single ready/EXTRACTING envelope; tests/api/reader-content.contract.test.ts locks the request shape and the frontend mapping. FP-1.5 adds the {$from,$to}-parameterized range read as a contract so an incremental loader can be built once a real 20k+ paragraph book proves too heavy — the loader itself is NOT built speculatively. FP-1.3: a book.pages field on GET /books/{id} (BP-1) will feed the max(page) ≤ published-pages guard.',
  },
  {
    id: 'DOWNLOADS',
    endpoints: [
      { method: 'get', path: '/users/me/saved-books', description: 'Saved books incl. optional offline/delivery metadata' },
      { method: 'get', path: '/users/me/recently-viewed', description: 'Recently viewed incl. same offline/delivery metadata' },
      { method: 'get', path: '/books/{id}/download', description: 'Resolvable download URL/receipt for a READY book' },
    ],
    status: 'pending',
    expected:
      'saved-books/recently-viewed item: { id, title, author, …, "downloaded": boolean, ' +
      '"file_size_mb": number, "content_format": "pdf|epub|…", "updated_at": ISO-8601 }. ' +
      'GET /books/{id}/download → { download_url: string, expires_in: number }.',
    note: 'BP-2: the frontend derives "downloaded" from IndexedDB today and treats the API `downloaded` field as a passthrough overlay; `file_size_mb` becomes the Downloads-tab size label and `content_format` the format badge. The optional receipt endpoints (GET/POST/DELETE /users/me/downloads[/{bookId}]) are not consumed by the frontend yet — added to BP-2 but not asserted here until the downloads manager needs them. GET /books/{id}/download must 404/409 while a book is EXTRACTING so the "refuse to mark downloaded while EXTRACTING" rule matches a server contract (BP-2.4).',
  },
  {
    id: 'TRANSLATION',
    featureFlag: 'TRANSLATION_ENHANCED',
    endpoints: [
      { method: 'post', path: '/translate', description: 'Translate a word or sentence with optional enhanced metadata' },
    ],
    status: 'pending',
    expected:
      'POST /translate body: { text:string, target_language:string, source_language?:string, ' +
      'context?:{ sentence?:string, paragraph?:string, book_title?:string, book_author?:string } }. ' +
      '200: { translated_text:string, source_language?:string, target_language?:string, ' +
      'phonetic?:string, part_of_speech?:string, ' +
      'definitions?:[{ meaning:string, context?:string, examples?:string[] }], ' +
      'examples?:[{ sentence:string, translation?:string }], ' +
      'alternatives?:[{ part_of_speech:string, meaning:string, context?:string }], ' +
      'difficulty?:number, root?:string, ' +
      'audio_urls?:{ american?:string, british?:string, slow?:string } }. ' +
      'The enhanced fields are only rendered when TRANSLATION_ENHANCED is on; a plain ' +
      'translation (translated_text only) is always sufficient.',
    note: 'FP-3 (BP-3): /translate is called by readerApi.translateText and is NOT in the verified 137-endpoint list, so the contract is runtime-unverified. The frontend always targets the user\'s translation-target preference (auto = app language) and, when known, sends source_language; context is optional and its absence makes the lookup word-only (a separate cache bucket so paragraph-context lookups never poison word lookups). Server returns the enhanced object whenever TRANSLATION_ENHANCED is requested; rate-limited per user per minute with the D10 RATE_LIMITED code. tests/api/translation.contract.test.ts locks the request shape and the frontend mapping.',
  },
]

export function getContract(id: string): ApiContract | undefined {
  return PENDING_CONTRACTS.find((c) => c.id === id)
}
