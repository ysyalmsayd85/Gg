'use client'

import apiClient from './client'
import { ApiError } from '@/lib/types/api'
import type { Bookmark, HighlightAnchor, Note } from '@/lib/types/reader'

// FP-1: single canonical shape for GET /books/{id}/content (see the BOOK_CONTENT
// contract in lib/api/contracts.ts). The legacy flat shape
// (paragraphs: string[] + pages?: number[]) is dropped — page numbers travel
// per-paragraph inside the canonical `paragraphs` array.

/**
 * Phase 4: the shipped `GET /books/{id}/content` chapter payload is
 * `{title, start_index}` — verified against the local backend. `id` and
 * `paragraph_count` are therefore optional: a chapter's extent runs from its
 * `start_index` to the next chapter's `start_index` (the last one runs to
 * `total_paragraphs`). When a deployment does send `paragraph_count` it is
 * honoured verbatim, so both shapes pass the same integrity check.
 */
export type BookChapter = {
  title: string
  start_index: number
  id?: string
  paragraph_count?: number
}

export type BookParagraph = {
  index: number
  text: string
  page?: number
}

export type BookContentExtracting = {
  status: 'EXTRACTING'
  progress_percent?: number
  eta_seconds?: number
}

/**
 * FP-1.5: chapter-range read over GET /books/{id}/content. `from`/`to` are
 * inclusive, book-wide paragraph indexes; the response is the same envelope
 * scoped to that slice. Added as a contract so an incremental loader can be
 * built without guessing the schema once a real 20k+ paragraph book shows up.
 */
export type ContentRange = {
  from: number
  to: number
}

export const MAX_PARAGRAPH_CHARS = 10_000

export const CONTENT_REJECT_REASONS = {
  BAD_REQUEST: 'BAD_REQUEST',
  CONTENT_INVALID: 'CONTENT_INVALID',
} as const

export type ContentRejectReason = (typeof CONTENT_REJECT_REASONS)[keyof typeof CONTENT_REJECT_REASONS]

export type BookContentFailed = {
  status: 'FAILED'
  reason?: ContentRejectReason
}

export type BookContentResponse = {
  status: 'ready'
  book_id: number
  language: string
  chapters?: BookChapter[]
  paragraphs: BookParagraph[]
  total_paragraphs: number
  extraction?: { engine: string; quality: string }
}

/**
 * T2.3: validates the per-paragraph page numbers coming from
 * GET /books/{id}/content. Returns null unless every paragraph has a valid
 * positive page, so callers can fall back to the ÷N heuristic.
 */
export function normalizeParagraphPages(
  pages: unknown,
  paragraphCount: number,
): number[] | null {
  if (!Array.isArray(pages) || paragraphCount < 1 || pages.length !== paragraphCount) {
    return null
  }
  for (const page of pages) {
    if (typeof page !== 'number' || !Number.isFinite(page) || page < 1) return null
  }
  return pages as number[]
}

/**
 * FP-1: derive the render-time page list from the canonical paragraph shape.
 * Missing pages become NaN so normalizeParagraphPages rejects the whole list
 * and callers fall back to the ÷N heuristic.
 */
export function paragraphPages(paragraphs: BookParagraph[]): number[] | null {
  return normalizeParagraphPages(
    paragraphs.map((p) => p.page ?? Number.NaN),
    paragraphs.length,
  )
}

// ---------------------------------------------------------------------------
// FP-1.3: content-integrity guards. These are pure detectors: instead of
// silently rendering garbage (empty/oversized paragraphs, binary mojibake,
// truncated last paragraphs, chapter gaps/overlaps, broken page numbers) they
// surface the problem so the reader can show an error.

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/
const MOJIBAKE_SMART = /\uFFFD/
// Typical UTF-8-bytes-read-as-Latin-1 artifacts (Ã©, â€, ØØØ …) — paired
// Latin-1 letters (U+00C0–U+00FF) followed by Latin-1 punctuation bytes
// (U+0080–U+00BF).
const MOJIBAKE_SEQUENCE = /[\u00C0-\u00FF][\u0080-\u00BF]/
const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/
const LETTER = /\p{L}/u
// RTL/nastaliq scripts whose text should be dominated by Arabic-script letters.
const ARABIC_SCRIPT_LANGUAGES = new Set(['ar', 'ur', 'fa', 'ps', 'ckb'])

export type ContentIntegrityIssue = string

/**
 * FP-1.3: flag text that is binary or has been decoded from the wrong
 * character set. `language` is used to check the Arabic-script ratio for RTL
 * languages, where scanned books most often degrade into mojibake.
 */
export function looksCorrupt(text: string, language?: string): boolean {
  if (CONTROL_CHARS.test(text) || MOJIBAKE_SMART.test(text)) return true
  if (MOJIBAKE_SEQUENCE.test(text)) return true
  const lang = language?.toLowerCase()
  if (lang && ARABIC_SCRIPT_LANGUAGES.has(lang)) {
    const letters = Array.from(text).filter((ch) => LETTER.test(ch))
    if (letters.length >= 8) {
      const arabic = letters.filter((ch) => ARABIC_SCRIPT.test(ch)).length
      if (arabic / letters.length < 0.5) return true
    }
  }
  return false
}

/**
 * FP-1.3: checks a single paragraph body. Returns the list of integrity
 * problems (empty slot → empty list means "clean").
 */
export function checkParagraphText(text: string, language?: string): ContentIntegrityIssue[] {
  const issues: ContentIntegrityIssue[] = []
  if (typeof text !== 'string') {
    return ['paragraph text is not a string']
  }
  if (text.trim().length === 0) {
    issues.push('paragraph is empty')
  } else if (text.length > MAX_PARAGRAPH_CHARS) {
    issues.push(`paragraph exceeds ${MAX_PARAGRAPH_CHARS} characters`)
  }
  if (looksCorrupt(text, language)) {
    issues.push('paragraph contains binary or mojibake bytes')
  }
  const danglingEnd = /[-ـ]\s*$/
  if (danglingEnd.test(text)) {
    issues.push('paragraph is truncated (dangling hyphen/tatweel)')
  }
  return issues
}

/**
 * The extent of a chapter in paragraphs. Prefers an explicit
 * `paragraph_count`; otherwise derives it from the next chapter's
 * `start_index`, and from `total` for the final chapter (the shipped
 * `{title, start_index}` contract carries no per-chapter count).
 */
function chapterExtent(
  chapter: BookChapter,
  nextStart: number | undefined,
  total: number,
): number {
  if (Number.isInteger(chapter.paragraph_count) && chapter.paragraph_count! >= 1) {
    return chapter.paragraph_count!
  }
  if (nextStart !== undefined && Number.isInteger(nextStart)) return nextStart - chapter.start_index
  return total - chapter.start_index
}

/**
 * FP-1.3: checks chapter coverage against total_paragraphs — no overlaps, no
 * gaps, exactly covering 0..total-1. Only meaningful when chapters exist.
 */
export function checkChapterIntegrity(
  chapters: BookChapter[] | undefined,
  total: number,
): ContentIntegrityIssue[] {
  if (!chapters || chapters.length === 0) return []
  const issues: ContentIntegrityIssue[] = []
  const sorted = [...chapters].sort((a, b) => a.start_index - b.start_index)
  let cursor = 0
  for (const [i, chapter] of sorted.entries()) {
    const label = chapter.title ?? chapter.id ?? `#${i}`
    if (!Number.isInteger(chapter.start_index) || chapter.start_index < 0) {
      issues.push(`chapter ${label} has an invalid start_index`)
      continue
    }
    const count = chapterExtent(chapter, sorted[i + 1]?.start_index, total)
    if (!Number.isInteger(count) || count < 1) {
      issues.push(`chapter ${label} has no paragraphs`)
      continue
    }
    if (chapter.start_index < cursor) {
      issues.push(`chapter ${label} overlaps a previous chapter at ${chapter.start_index}`)
    } else if (chapter.start_index > cursor) {
      issues.push(`uncovered gap before chapter ${label} at ${chapter.start_index}`)
    }
    cursor = chapter.start_index + count
  }
  if (cursor > total) issues.push('chapters extend beyond total_paragraphs')
  else if (cursor < total) issues.push('chapters do not cover the whole book')
  return issues
}

/**
 * FP-1.5: a range slice must come back with exactly the requested inclusive
 * indexes — total length `to-from+1` and `paragraph[i].index === from+i`.
 * Slices that renumber indexes would break every anchor/bookmark/position.
 */
export function assertRangeIntegrity(
  paragraphs: BookParagraph[],
  from: number,
  to: number,
): ContentIntegrityIssue[] {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < from) {
    return [`invalid range (${from}..${to})`]
  }
  const issues: ContentIntegrityIssue[] = []
  const expectedLength = to - from + 1
  if (paragraphs.length !== expectedLength) {
    issues.push(
      `range slice length ${paragraphs.length} does not match requested ${from}..${to} (${expectedLength})`,
    )
  }
  paragraphs.forEach((paragraph, offset) => {
    if (paragraph?.index !== from + offset) {
      issues.push(`paragraph index ${paragraph?.index} at offset ${offset} is not book-wide ${from + offset}`)
    }
  })
  return issues
}

/**
 * FP-1.3: full integrity pass over a ready content payload. Options:
 * - `trustBookLevelChapters` (range reads): chapters describe the whole book,
 *   so their closed-coverage over `total_paragraphs` is only asserted for the
 *   full-book read, never for a from/to slice.
 */
export function checkContentIntegrity(
  content: BookContentResponse,
  options: { trustBookLevelChapters?: boolean } = {},
): ContentIntegrityIssue[] {
  const issues: ContentIntegrityIssue[] = []
  const paragraphs = content.paragraphs ?? []
  paragraphs.forEach((paragraph, index) => {
    const textIssues = checkParagraphText(paragraph?.text ?? '', content.language)
    textIssues.forEach((issue) => issues.push(`paragraph[${index}]: ${issue}`))
  })
  if (
    Array.isArray(content.paragraphs) &&
    Number.isInteger(content.total_paragraphs) &&
    content.total_paragraphs >= 0 &&
    content.paragraphs.length !== content.total_paragraphs
  ) {
    issues.push(
      `total_paragraphs (${content.total_paragraphs}) does not match paragraphs.length (${content.paragraphs.length})`,
    )
  }
  if (!options.trustBookLevelChapters) {
    issues.push(...checkChapterIntegrity(content.chapters, content.total_paragraphs))
  }
  return issues
}

/**
 * FP-1.3 (T5): page numbers must be monotonically non-decreasing, start at 1,
 * and never exceed the published page count of the book when GET /books/{id}
 * provides one (`bookPages`). Empty page lists (÷N heuristic) are fine.
 */
export function assertPageIntegrity(
  pages: number[],
  bookPages?: number | null,
): ContentIntegrityIssue[] {
  if (!pages || pages.length === 0) return []
  const issues: ContentIntegrityIssue[] = []
  if (pages[0] !== 1) issues.push(`first paragraph is not on page 1 (${pages[0]})`)
  let previous = pages[0]
  for (let i = 1; i < pages.length; i += 1) {
    if (pages[i] < previous) {
      issues.push(`page number decreases at paragraph ${i} (${pages[i]} < ${previous})`)
      break
    }
    previous = pages[i]
  }
  let maxPage = pages[0]
  for (const page of pages) {
    if (page > maxPage) maxPage = page
  }
  if (
    typeof bookPages === 'number' &&
    Number.isFinite(bookPages) &&
    bookPages >= 1 &&
    maxPage > bookPages
  ) {
    issues.push(`page ${maxPage} exceeds the book's ${bookPages} pages`)
  }
  return issues
}

export type ContentResult = BookContentResponse | BookContentExtracting | BookContentFailed

export type BookmarksResponse = {
  bookmarks: Bookmark[]
  total: number
}

export type NotesResponse = {
  notes: Note[]
  total: number
}

type RawBookmark = {
  id: string | number
  page: number
  label?: string
  created_at?: string
  savedAt?: string
}

type RawHighlightAnchor = {
  paragraph_index: number
  start_offset: number
  end_offset: number
}

function mapAnchor(raw: RawHighlightAnchor | undefined | null): HighlightAnchor | undefined {
  if (!raw) return undefined
  const { paragraph_index, start_offset, end_offset } = raw
  if (
    typeof paragraph_index !== 'number' ||
    typeof start_offset !== 'number' ||
    typeof end_offset !== 'number' ||
    end_offset <= start_offset
  ) {
    return undefined
  }
  return { paragraph_index, start_offset, end_offset }
}

type RawNote = {
  id: string | number
  page: number
  quote: string
  note?: string
  color?: string
  created_at?: string
  createdAt?: string
  anchor?: RawHighlightAnchor | null
}

function mapBookmark(raw: RawBookmark): Bookmark {
  return {
    id: String(raw.id),
    page: raw.page,
    label: raw.label ?? '',
    savedAt: raw.savedAt ?? raw.created_at ?? '',
  }
}

function mapNote(raw: RawNote): Note {
  return {
    id: String(raw.id),
    page: raw.page,
    quote: raw.quote,
    note: raw.note,
    color: raw.color ?? '#1D4ED8',
    createdAt: raw.createdAt ?? raw.created_at ?? '',
    anchor: mapAnchor(raw.anchor),
  }
}

async function getBookContent(bookId: number, range?: ContentRange, signal?: AbortSignal): Promise<ContentResult> {
  try {
    // FP-1.5: the optional chapter-range read travels as `from`/`to` query
    // params over the same endpoint; the envelope (and the EXTRACTING mapping)
    // is identical, just scoped to the requested slice. FP-2: an optional
    // AbortSignal lets the downloads manager cancel an in-flight content fetch
    // (kept out of the request config unless actually provided so contract
    // tests keep asserting the exact shapes).
    const url = `/books/${bookId}/content`
    const config: { params?: ContentRange; signal?: AbortSignal } = {}
    if (range) config.params = range
    if (signal) config.signal = signal
    const response =
      range || signal
        ? await apiClient.get<BookContentResponse | BookContentExtracting>(url, config)
        : await apiClient.get<BookContentResponse | BookContentExtracting>(url)
    const data = response.data

    if (data.status === 'EXTRACTING') {
      return {
        status: 'EXTRACTING',
        progress_percent: data.progress_percent,
        eta_seconds: data.eta_seconds,
      }
    }

    // FP-1.3: never render content that fails the integrity checks. A content
    // payload with empty/oversized/mojibake paragraphs, truncated last
    // paragraph, out-of-coverage chapters or mismatched counts is an error,
    // not something to display. Range slices keep the per-paragraph guards
    // plus the FP-1.5 index contract (stable book-wide indexes), but skip the
    // book-level chapter-coverage check chapters can't satisfy on a slice.
    const integrityIssues = checkContentIntegrity(data, {
      trustBookLevelChapters: Boolean(range),
    })
    if (range) {
      integrityIssues.push(...assertRangeIntegrity(data.paragraphs ?? [], range.from, range.to))
    }
    if (integrityIssues.length > 0) {
      // eslint-disable-next-line no-console
      console.warn(
        `[reader] content integrity rejected (book ${bookId}${range ? ` range ${range.from}..${range.to}` : ''}): ${integrityIssues.join('; ')}`,
      )
      return { status: 'FAILED', reason: CONTENT_REJECT_REASONS.CONTENT_INVALID }
    }

    return data
  } catch (error) {
    // FP-1: single defensive mapper for 400. A 400 means this request cannot
    // be served as content (unknown book id / nothing extractable); surface it
    // as a typed FAILED result so the reader shows an error instead of
    // rendering garbage or falling into an untyped path.
    if (error instanceof ApiError && error.status === 400) {
      return { status: 'FAILED', reason: CONTENT_REJECT_REASONS.BAD_REQUEST }
    }
    throw error
  }
}

async function getBookmarks(bookId: number): Promise<Bookmark[]> {
  const response = await apiClient.get<{ bookmarks: RawBookmark[]; total: number }>(`/books/${bookId}/bookmarks`)
  return response.data.bookmarks.map(mapBookmark)
}

async function createBookmark(bookId: number, data: { page: number; label: string }): Promise<Bookmark> {
  const response = await apiClient.post<RawBookmark>(`/books/${bookId}/bookmarks`, data)
  return mapBookmark(response.data)
}

async function deleteBookmark(bookId: number, bookmarkId: string): Promise<void> {
  await apiClient.delete(`/books/${bookId}/bookmarks/${bookmarkId}`)
}

async function getNotes(bookId: number): Promise<Note[]> {
  const response = await apiClient.get<{ notes: RawNote[]; total: number }>(`/books/${bookId}/notes`)
  return response.data.notes.map(mapNote)
}

async function createNote(
  bookId: number,
  data: { page: number; quote: string; note?: string; color: string; anchor?: HighlightAnchor },
): Promise<Note> {
  const response = await apiClient.post<RawNote>(`/books/${bookId}/notes`, data)
  return mapNote(response.data)
}

async function deleteNote(bookId: number, noteId: string): Promise<void> {
  await apiClient.delete(`/books/${bookId}/notes/${noteId}`)
}

async function updateNote(
  bookId: number,
  noteId: string,
  patch: { quote?: string; note?: string; color?: string },
): Promise<Note> {
  const response = await apiClient.patch<RawNote>(`/books/${bookId}/notes/${noteId}`, patch)
  return mapNote(response.data)
}

export interface TranslationDefinition {
  meaning: string
  context?: string
  examples?: string[]
}

export interface TranslationExample {
  sentence: string
  translation?: string
}

export interface TranslationAlternative {
  part_of_speech: string
  meaning: string
  context?: string
}

export type TranslateResponse = {
  translated_text: string
  source_language?: string
  target_language?: string
  phonetic?: string
  part_of_speech?: string
  definitions?: TranslationDefinition[]
  examples?: TranslationExample[]
  alternatives?: TranslationAlternative[]
  difficulty?: number
  root?: string
  audio_urls?: {
    american?: string
    british?: string
    slow?: string
  }
}

interface TranslateRequest {
  text: string
  target_language: string
  source_language?: string
  context?: {
    sentence?: string
    paragraph?: string
    book_title?: string
    book_author?: string
  }
}

async function translateText(
  text: string,
  targetLanguage: string,
  sourceLanguage?: string,
  context?: TranslateRequest['context'],
  signal?: AbortSignal,
): Promise<TranslateResponse> {
  const response = await apiClient.post<TranslateResponse>(
    '/translate',
    {
      text,
      target_language: targetLanguage,
      ...(sourceLanguage ? { source_language: sourceLanguage } : {}),
      ...(context ? { context } : {}),
    } satisfies TranslateRequest,
    signal ? { signal } : undefined,
  )
  return response.data
}

export const readerApi = {
  getBookContent,
  getBookmarks,
  createBookmark,
  deleteBookmark,
  getNotes,
  createNote,
  updateNote,
  deleteNote,
  translateText,
}
