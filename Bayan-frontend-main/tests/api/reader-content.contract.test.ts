import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readerApi, paragraphPages } from '@/lib/api/reader'
import { getContract } from '@/lib/api/contracts'
import apiClient from '@/lib/api/client'

// FP-1: canonical GET /books/{id}/content envelope asserted without a live
// backend (shared axios client mocked). Locks the URL, method, and the
// frontend's mapping from the two canonical response shapes (200 ready /
// 202 extracting) into the shapes the reader consumes. FP-1.3: the ready
// fixture must pass the integrity guards (chapters closed-cover the book).

vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn() },
}))

const CANONICAL_READY = {
  status: 'ready' as const,
  book_id: 123,
  language: 'ar',
  chapters: [
    { id: 'ch1', title: 'الفصل الأول', start_index: 0, paragraph_count: 120 },
    { id: 'ch2', title: 'الفصل الثاني', start_index: 120, paragraph_count: 100 },
  ],
  paragraphs: Array.from({ length: 220 }, (_, i) => ({
    index: i,
    text:
      i === 0
        ? 'في بداية كان الكلمة، وُلِدت الفكرةُ في صباحاتِ المدينةِ القديمة.'
        : i === 219
          ? 'وتنتهي الرحلة حيث بدأت — على شاطئِ الحكاية.'
          : `فقرة ${i + 1} من نص الكتاب الممسوح ضوئيًا.`,
    page: Math.floor(i / 100) + 1,
  })),
  total_paragraphs: 220,
  extraction: { engine: 'bayan-scanner-v1', quality: 'high' },
}

describe('reader-content contract (FP-1)', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('registry declares the canonical GET /books/{id}/content endpoint', () => {
    const contract = getContract('BOOK_CONTENT')
    expect(contract).toBeDefined()
    expect(contract!.endpoints).toContainEqual({
      method: 'get',
      path: '/books/{id}/content',
      description: expect.any(String),
    })
    expect(contract!.expected).toContain('paragraph_count')
    expect(contract!.expected).toContain('progress_percent')
  })

  it('registry declares the FP-1.5 chapter-range read variant', () => {
    const contract = getContract('BOOK_CONTENT')
    expect(contract!.endpoints).toContainEqual({
      method: 'get',
      path: '/books/{id}/content?from={index}&to={index}',
      description: expect.any(String),
    })
    expect(contract!.expected).toContain('scoped to that paragraph slice')
  })

  it('reads a chapter-range slice via from/to query params', async () => {
    const slice = {
      status: 'ready' as const,
      book_id: 123,
      language: 'ar',
      chapters: [],
      paragraphs: CANONICAL_READY.paragraphs.slice(120, 220),
      total_paragraphs: 100,
      extraction: { engine: 'bayan-scanner-v1', quality: 'high' },
    }
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: slice })

    const result = await readerApi.getBookContent(123, { from: 120, to: 219 })

    expect(apiClient.get).toHaveBeenCalledWith('/books/123/content', {
      params: { from: 120, to: 219 },
    })
    expect(result.status).toBe('ready')
  })

  it('does not enforce book-level chapter closed-coverage on a range slice', async () => {
    const slice = {
      status: 'ready' as const,
      book_id: 123,
      language: 'ar',
      // Book-level chapter metadata: its start_index/count span the whole book
      // (220 paragraphs in the filled fixture) and can never closed-cover a
      // 100-paragraph slice — the slice reader must trust it, not reject it.
      chapters: [{ id: 'ch2', title: 'الفصل الثاني', start_index: 120, paragraph_count: 100 }],
      paragraphs: CANONICAL_READY.paragraphs.slice(120, 220),
      total_paragraphs: 100,
    }
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: slice })

    const result = await readerApi.getBookContent(123, { from: 120, to: 219 })

    expect(result.status).toBe('ready')
  })

  it('still refuses a range slice with an empty paragraph (FP-1.3 guards the slice too)', async () => {
    const paragraphs = CANONICAL_READY.paragraphs.slice(120, 220).map((p, offset) =>
      offset === 0 ? { ...p, text: '' } : p,
    )
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        status: 'ready' as const,
        book_id: 123,
        language: 'ar',
        paragraphs,
        total_paragraphs: paragraphs.length,
      },
    })

    const result = await readerApi.getBookContent(123, { from: 120, to: 219 })

    expect(result.status).toBe('FAILED')
    expect(result).toEqual({ status: 'FAILED', reason: 'CONTENT_INVALID' })
  })

  it('rejects a range slice that renumbers book-wide paragraph indexes', async () => {
    const renumbered = CANONICAL_READY.paragraphs
      .slice(120, 220)
      .map((p, offset) => ({ ...p, index: offset }))
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        status: 'ready' as const,
        book_id: 123,
        language: 'ar',
        paragraphs: renumbered,
        total_paragraphs: renumbered.length,
      },
    })

    const result = await readerApi.getBookContent(123, { from: 120, to: 219 })

    expect(result.status).toBe('FAILED')
    expect(result).toEqual({ status: 'FAILED', reason: 'CONTENT_INVALID' })
  })

  it('maps the 202 EXTRACTING envelope on a range read too', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { status: 'EXTRACTING', progress_percent: 42, eta_seconds: 300 },
    })

    const result = await readerApi.getBookContent(123, { from: 0, to: 9 })

    expect(apiClient.get).toHaveBeenCalledWith('/books/123/content', {
      params: { from: 0, to: 9 },
    })
    expect(result.status).toBe('EXTRACTING')
  })

  it('reads content from GET /books/{id}/content', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: CANONICAL_READY })

    const result = await readerApi.getBookContent(123)

    expect(apiClient.get).toHaveBeenCalledWith('/books/123/content')
    expect(apiClient.get).toHaveBeenCalledTimes(1)
    expect(result.status).toBe('ready')
  })

  it('maps the canonical 200 shape to paragraphs, pages, and chapters', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: CANONICAL_READY })

    const result = await readerApi.getBookContent(123)

    expect(result.status).toBe('ready')
    if (result.status !== 'ready') throw new Error('expected a content payload, got EXTRACTING/FAILED')
    expect(result.book_id).toBe(123)
    expect(result.language).toBe('ar')
    expect(result.paragraphs).toEqual(CANONICAL_READY.paragraphs)
    expect(result.total_paragraphs).toBe(220)
    expect(result.extraction).toEqual({ engine: 'bayan-scanner-v1', quality: 'high' })
    const pages = paragraphPages(result.paragraphs)
    expect(pages).toHaveLength(220)
    expect(pages![0]).toBe(1)
    expect(pages![219]).toBe(3)
    expect(result.chapters).toEqual(CANONICAL_READY.chapters)
  })

  it('maps the 202 EXTRACTING envelope to the extracting sentinel', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { status: 'EXTRACTING', progress_percent: 42, eta_seconds: 300 },
    })

    const result = await readerApi.getBookContent(123)

    expect(apiClient.get).toHaveBeenCalledWith('/books/123/content')
    expect(result.status).toBe('EXTRACTING')
  })

  it('refuses to render content that fails the integrity guards (FP-1.3)', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        status: 'ready' as const,
        book_id: 123,
        language: 'ar',
        paragraphs: [{ index: 0, text: '', page: 1 }],
        total_paragraphs: 1,
      },
    })

    const result = await readerApi.getBookContent(123)

    expect(result.status).toBe('FAILED')
    expect(result).toEqual({ status: 'FAILED', reason: 'CONTENT_INVALID' })
  })

  it('passes the closed-coverage ready fixture through the integrity guards', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: CANONICAL_READY })

    const result = await readerApi.getBookContent(123)

    expect(result.status).toBe('ready')
  })
})