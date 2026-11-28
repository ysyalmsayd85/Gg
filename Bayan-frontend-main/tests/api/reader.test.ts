import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readerApi, normalizeParagraphPages, paragraphPages, checkParagraphText, checkContentIntegrity, assertPageIntegrity, MAX_PARAGRAPH_CHARS } from '@/lib/api/reader'
import { ApiError, ErrorCode } from '@/lib/types/api'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}))

describe('readerApi', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('getBookContent returns the canonical ready paragraphs with page numbers', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        status: 'ready',
        book_id: 1,
        language: 'ar',
        chapters: [{ id: 'ch1', title: 'Ch1', start_index: 0, paragraph_count: 2 }],
        paragraphs: [
          { index: 0, text: 'Para 1', page: 1 },
          { index: 1, text: 'Para 2', page: 2 },
        ],
        total_paragraphs: 2,
        extraction: { engine: 'bayan-scanner-v1', quality: 'high' },
      },
    })

    const result = await readerApi.getBookContent(1)

    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith('/books/1/content')
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') throw new Error('expected a ready payload')
    expect(result.book_id).toBe(1)
    expect(result.language).toBe('ar')
    expect(result.paragraphs).toEqual([
      { index: 0, text: 'Para 1', page: 1 },
      { index: 1, text: 'Para 2', page: 2 },
    ])
    expect(result.total_paragraphs).toBe(2)
    expect(result.extraction).toEqual({ engine: 'bayan-scanner-v1', quality: 'high' })
    expect(paragraphPages(result.paragraphs)).toEqual([1, 2])
  })

  it('getBookContent returns EXTRACTING status with progress for 202', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { status: 'EXTRACTING', progress_percent: 42, eta_seconds: 300 },
    })

    const result = await readerApi.getBookContent(1)

    expect(result.status).toBe('EXTRACTING')
    if (result.status === 'EXTRACTING') {
      expect(result.progress_percent).toBe(42)
      expect(result.eta_seconds).toBe(300)
    }
  })

  it('getBookContent maps a 400 response to FAILED/BAD_REQUEST (defensive mapper)', async () => {
    vi.mocked(apiClient.get).mockRejectedValue(
      new ApiError(ErrorCode.INVALID_INPUT, 400, 'Book content unavailable'),
    )

    const result = await readerApi.getBookContent(1)

    expect(result).toEqual({ status: 'FAILED', reason: 'BAD_REQUEST' })
  })

  it('getBookContent rethrows non-400 errors', async () => {
    vi.mocked(apiClient.get).mockRejectedValue(new Error('Network error'))

    await expect(readerApi.getBookContent(1)).rejects.toThrow('Network error')
  })

  it('getBookmarks returns bookmarks array', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { bookmarks: [{ id: 'bm1', page: 10, label: 'Chapter 1', created_at: '' }], total: 1 },
    })

    const result = await readerApi.getBookmarks(1)

    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith('/books/1/bookmarks')
    expect(result).toHaveLength(1)
    expect(result[0].page).toBe(10)
  })

  it('getBookmarks maps created_at to savedAt and coerces ids', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { bookmarks: [{ id: 42, page: 3, created_at: '2026-01-01T00:00:00Z' }], total: 1 },
    })

    const result = await readerApi.getBookmarks(1)

    expect(result[0]).toEqual({ id: '42', page: 3, label: '', savedAt: '2026-01-01T00:00:00Z' })
  })

  it('createBookmark calls POST', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'bm1', page: 5, label: 'Note', created_at: '' } })

    const result = await readerApi.createBookmark(1, { page: 5, label: 'Note' })

    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/books/1/bookmarks', { page: 5, label: 'Note' })
    expect(result.page).toBe(5)
  })

  it('deleteBookmark calls DELETE', async () => {
    await readerApi.deleteBookmark(1, 'bm1')
    expect(vi.mocked(apiClient.delete)).toHaveBeenCalledWith('/books/1/bookmarks/bm1')
  })

  it('getNotes returns notes', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { notes: [{ id: 'n1', page: 3, quote: 'text', color: 'yellow', created_at: '' }], total: 1 },
    })
    const result = await readerApi.getNotes(1)
    expect(result).toHaveLength(1)
  })

  it('getNotes maps created_at to createdAt and defaults color', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { notes: [{ id: 7, page: 2, quote: 'text', created_at: '2026-01-01T00:00:00Z' }], total: 1 },
    })

    const result = await readerApi.getNotes(1)

    expect(result[0]).toEqual({ id: '7', page: 2, quote: 'text', note: undefined, color: '#1D4ED8', createdAt: '2026-01-01T00:00:00Z' })
  })

  it('createNote calls POST', async () => {
    const noteData = { page: 3, quote: 'Quote', color: 'yellow' }
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'n1', ...noteData, created_at: '' } })
    const result = await readerApi.createNote(1, noteData)
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/books/1/notes', noteData)
    expect(result.quote).toBe('Quote')
  })

  it('createNote round-trips the highlight anchor', async () => {
    const anchor = { paragraph_index: 10, start_offset: 2, end_offset: 7 }
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { id: 'n2', page: 3, quote: 'Quote', note: 'note', color: 'yellow', anchor, created_at: '' },
    })
    const result = await readerApi.createNote(1, { page: 3, quote: 'Quote', color: 'yellow', anchor })
    expect(result.anchor).toEqual(anchor)
  })

  it('deleteNote calls DELETE', async () => {
    await readerApi.deleteNote(1, 'n1')
    expect(vi.mocked(apiClient.delete)).toHaveBeenCalledWith('/books/1/notes/n1')
  })

  it('getNotes propagates valid anchors and drops malformed ones', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        notes: [
          { id: 'a1', page: 1, quote: 'x', anchor: { paragraph_index: 0, start_offset: 0, end_offset: 4 } },
          { id: 'a2', page: 1, quote: 'y', anchor: { paragraph_index: 0, start_offset: 5, end_offset: 3 } },
          { id: 'a3', page: 1, quote: 'z', anchor: null },
        ],
        total: 3,
      },
    })
    const result = await readerApi.getNotes(1)
    expect(result[0].anchor).toEqual({ paragraph_index: 0, start_offset: 0, end_offset: 4 })
    expect(result[1].anchor).toBeUndefined()
    expect(result[2].anchor).toBeUndefined()
  })

  it('getBookContent surfaces chapter metadata; pages revert to the heuristic when absent', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        status: 'ready',
        book_id: 1,
        language: 'ar',
        paragraphs: [{ index: 0, text: 'p0' }, { index: 1, text: 'p1' }],
        total_paragraphs: 2,
        chapters: [{ id: 'ch1', title: 'Ch1', start_index: 0, paragraph_count: 2 }],
      },
    })
    const result = await readerApi.getBookContent(1)
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') throw new Error('expected a ready payload')
    expect(result.chapters).toEqual([{ id: 'ch1', title: 'Ch1', start_index: 0, paragraph_count: 2 }])
    expect(paragraphPages(result.paragraphs)).toBeNull()
  })

  it('translateText posts the basic request shape', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { translated_text: 'Hello' } })
    const result = await readerApi.translateText('مرحبا', 'en')
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/translate', {
      text: 'مرحبا',
      target_language: 'en',
    }, undefined)
    expect(result.translated_text).toBe('Hello')
  })

  it('translateText includes source language, context, and abort signal when provided', async () => {
    const signal = new AbortController().signal
    const context = { sentence: 'مرحبا', paragraph: 'سطر', book_title: 'كتاب', book_author: 'مؤلف' }
    vi.mocked(apiClient.post).mockResolvedValue({ data: { translated_text: 'Hello' } })
    await readerApi.translateText('مرحبا', 'en', 'ar', context, signal)
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/translate', {
      text: 'مرحبا',
      target_language: 'en',
      source_language: 'ar',
      context,
    }, { signal })
  })

  it('translateText omits the context object when absent', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { translated_text: 'Hello' } })
    await readerApi.translateText('مرحبا', 'en', 'ar')
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/translate', {
      text: 'مرحبا',
      target_language: 'en',
      source_language: 'ar',
    }, undefined)
  })
})

describe('normalizeParagraphPages', () => {
  it('accepts a valid index-aligned pages array', () => {
    expect(normalizeParagraphPages([1, 1, 2], 3)).toEqual([1, 1, 2])
  })

  it('rejects when lengths mismatch', () => {
    expect(normalizeParagraphPages([1, 2], 3)).toBeNull()
  })

  it('rejects non-numeric or non-positive entries', () => {
    expect(normalizeParagraphPages([1, undefined, 2] as unknown as number[], 3)).toBeNull()
    expect(normalizeParagraphPages([0, 1], 2)).toBeNull()
    expect(normalizeParagraphPages([Number.NaN], 1)).toBeNull()
  })

  it('rejects empty or missing arrays', () => {
    expect(normalizeParagraphPages([], 0)).toBeNull()
    expect(normalizeParagraphPages(undefined, 3)).toBeNull()
  })
})

describe('content integrity guards (FP-1.3)', () => {
  const readyContent = (overrides: Partial<{
    paragraphs: { index: number; text: string; page?: number }[]
    chapters: { id: string; title: string; start_index: number; paragraph_count: number }[]
    total_paragraphs: number
  }> = {}) => ({
    status: 'ready' as const,
    book_id: 1,
    language: 'ar',
    chapters: overrides.chapters ?? [{ id: 'ch1', title: 'Ch1', start_index: 0, paragraph_count: 2 }],
    paragraphs: overrides.paragraphs ?? [
      { index: 0, text: 'الفصل الأول: ولادة الفكرة.', page: 1 },
      { index: 1, text: 'ثم تتابعت الأحداث في المدينة المسائية.', page: 2 },
    ],
    total_paragraphs: overrides.total_paragraphs ?? (overrides.paragraphs?.length ?? 2),
  })

  it('accepts clean Arabic content (with tashkeel), closed chapters and valid pages', () => {
    const content = readyContent({
      chapters: [
        { id: 'ch1', title: 'الأول', start_index: 0, paragraph_count: 2 },
      ],
    })
    expect(checkContentIntegrity(content)).toEqual([])
    expect(checkParagraphText('قالَ الصباحُ للمدينةِ القديمةِ: استيقظي.', 'ar')).toEqual([])
    expect(assertPageIntegrity([1, 1, 2, 3], 120)).toEqual([])
  })

  it('rejects empty paragraphs', () => {
    expect(checkParagraphText('   ', 'ar')).toContain('paragraph is empty')
    const content = readyContent({
      paragraphs: [
        { index: 0, text: 'فكرة.', page: 1 },
        { index: 1, text: '', page: 2 },
      ],
    })
    expect(checkContentIntegrity(content).join('; ')).toContain('paragraph is empty')
  })

  it('rejects oversized paragraphs (> MAX_PARAGRAPH_CHARS)', () => {
    expect(checkParagraphText('x'.repeat(MAX_PARAGRAPH_CHARS + 1), 'en').join('; ')).toContain(
      'exceeds',
    )
    expect(checkParagraphText('x'.repeat(MAX_PARAGRAPH_CHARS), 'en')).toEqual([])
  })

  it('rejects binary and control characters', () => {
    expect(checkParagraphText('line\u0000break', 'en').join('; ')).toContain('binary or mojibake')
    expect(checkParagraphText('tab\there', 'en')).toEqual([])
  })

  it('rejects UTF-8/Latin-1 mojibake in RTL arabic-script content', () => {
    const mojibake = 'š\u001fÃ\u0082Â§å\u0090\u00bdÃ\u0094ÂºÃ\u0082Â§'
    expect(checkParagraphText(mojibake, 'ar').join('; ')).toContain('binary or mojibake')
    const latinReplacement = '\uFFFD \uFFFD \uFFFD'
    expect(checkParagraphText(latinReplacement, 'ur').join('; ')).toContain('binary or mojibake')
  })

  it('flags truncated paragraphs with a dangling hyphen or tatweel', () => {
    expect(checkParagraphText('وفي آخر الليل انقطع الكلام -', 'ar').join('; ')).toContain(
      'truncated',
    )
    expect(checkParagraphText('وكتابٌ بلا نهايةِ خُلقتَ به.', 'ar')).toEqual([])
  })

  it('flags chapter gaps and overlaps', () => {
    const gapped = readyContent({
      chapters: [
        { id: 'ch1', title: 'الأول', start_index: 0, paragraph_count: 2 },
        { id: 'ch2', title: 'الثاني', start_index: 3, paragraph_count: 1 },
      ],
      total_paragraphs: 3,
    })
    const overlapped = readyContent({
      chapters: [
        { id: 'ch1', title: 'الأول', start_index: 0, paragraph_count: 2 },
        { id: 'ch2', title: 'الثاني', start_index: 1, paragraph_count: 2 },
      ],
      total_paragraphs: 3,
    })
    expect(checkContentIntegrity(gapped).join('; ')).toContain('gap')
    expect(checkContentIntegrity(overlapped).join('; ')).toContain('overlap')
  })

  it('flags chapters that do not cover the whole book', () => {
    const partial = readyContent({
      chapters: [
        { id: 'ch1', title: 'الأول', start_index: 0, paragraph_count: 1 },
      ],
      total_paragraphs: 2,
    })
    expect(checkContentIntegrity(partial).join('; ')).toContain('do not cover')
  })

  it('flags a total_paragraphs mismatch', () => {
    const content = readyContent({ total_paragraphs: 99 })
    expect(checkContentIntegrity(content).join('; ')).toContain('total_paragraphs')
  })

  it('skips chapter coverage when no chapters exist', () => {
    const content = readyContent({ chapters: [] })
    expect(checkContentIntegrity(content)).toEqual([])
  })

  it('Phase 4: accepts the shipped {title, start_index} chapter shape (no id/paragraph_count)', () => {
    // The local backend returns exactly this shape; the reader must render it.
    const shipped = readyContent({
      chapters: [
        { title: 'الفصل الأول', start_index: 0 },
        { title: 'الفصل الثاني', start_index: 8 },
        { title: 'الفصل الثالث', start_index: 16 },
      ],
      paragraphs: Array.from({ length: 24 }, (_, i) => ({
        index: i,
        text: `الفقرة ${i} من كتاب الاختبار.`,
        page: Math.floor(i / 8) + 1,
      })),
      total_paragraphs: 24,
    })
    expect(checkContentIntegrity(shipped)).toEqual([])
  })

  it('Phase 4: derived extents still reject starts beyond total and duplicate starts', () => {
    // With start_index-only chapters, coverage is fully determined by the
    // starts, so what remains detectable is a chapter that starts past the end
    // of the book, and two chapters sharing a start (a zero-extent chapter).
    const beyond = readyContent({
      chapters: [
        { title: 'الأول', start_index: 0 },
        { title: 'الثاني', start_index: 5 },
      ],
      paragraphs: [{ index: 0, text: 'نص.', page: 1 }],
      total_paragraphs: 1,
    })
    expect(checkContentIntegrity(beyond).join('; ')).toContain('has no paragraphs')
    expect(checkContentIntegrity(beyond).join('; ')).toContain('extend beyond')

    const duplicate = readyContent({
      chapters: [
        { title: 'الأول', start_index: 0 },
        { title: 'الثاني', start_index: 0 },
      ],
      paragraphs: [{ index: 0, text: 'نص.', page: 1 }],
      total_paragraphs: 1,
    })
    expect(checkContentIntegrity(duplicate).join('; ')).toContain('has no paragraphs')
  })

  it('Phase 4: an explicit paragraph_count is still honoured for gap/overlap detection', () => {
    const gapped = readyContent({
      chapters: [
        { title: 'الأول', start_index: 0, paragraph_count: 1 },
        { title: 'الثاني', start_index: 3, paragraph_count: 1 },
      ],
      paragraphs: [{ index: 0, text: 'نص.', page: 1 }],
      total_paragraphs: 2,
    })
    expect(checkContentIntegrity(gapped).join('; ')).toContain('gap')
  })

  it('Phase 4: a zero-extent chapter is still flagged as having no paragraphs', () => {
    const empty = readyContent({
      chapters: [
        { title: 'الأول', start_index: 0 },
        { title: 'الثاني', start_index: 1 },
      ],
      paragraphs: [{ index: 0, text: 'نص.', page: 1 }],
      total_paragraphs: 1,
    })
    expect(checkContentIntegrity(empty).join('; ')).toContain('has no paragraphs')
  })

  it('assertPageIntegrity rejects non-monotonic pages and starting above 1', () => {
    expect(assertPageIntegrity([1, 2, 2, 3, 4])).toEqual([])
    expect(assertPageIntegrity([1, 2, 2, 1, 3]).join('; ')).toContain('decreases')
    expect(assertPageIntegrity([2, 3, 4]).join('; ')).toContain('page 1')
  })

  it('assertPageIntegrity rejects pages beyond the published book page count', () => {
    expect(assertPageIntegrity([1, 2, 3], 2).join('; ')).toContain('exceeds')
    expect(assertPageIntegrity([1, 2, 3], 3)).toEqual([])
    expect(assertPageIntegrity([1, 2, 3], null)).toEqual([])
    expect(assertPageIntegrity([], 5)).toEqual([])
  })

  it('getBookContent returns FAILED/CONTENT_INVALID when integrity checks fail', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        status: 'ready',
        book_id: 1,
        language: 'ar',
        paragraphs: [{ index: 0, text: '' }],
        total_paragraphs: 1,
      },
    })

    const result = await readerApi.getBookContent(1)

    expect(result).toEqual({ status: 'FAILED', reason: 'CONTENT_INVALID' })
  })
})
