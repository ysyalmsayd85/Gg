import { describe, it, expect, beforeEach } from 'vitest'
import { useReaderStore } from '@/lib/stores/reader-store'

describe('reader-store', () => {
  beforeEach(() => {
    useReaderStore.setState({
      bookId: null, bookMeta: null, paragraphs: [], bookmarks: [], notes: [],
      loading: true, error: null,
    })
    localStorage.clear()
  })

  it('setBookId updates bookId', () => {
    useReaderStore.getState().setBookId('b1')
    expect(useReaderStore.getState().bookId).toBe('b1')
  })

  it('setParagraphs sets paragraphs', () => {
    useReaderStore.getState().setParagraphs(['p1', 'p2'])
    expect(useReaderStore.getState().paragraphs).toHaveLength(2)
  })

  it('addBookmark adds to bookmarks', () => {
    const bm = { id: 'bm1', page: 5, label: 'Chapter', savedAt: '' }
    useReaderStore.getState().addBookmark(bm)
    expect(useReaderStore.getState().bookmarks).toHaveLength(1)
    expect(useReaderStore.getState().bookmarks[0].page).toBe(5)
  })

  it('removeBookmark removes by id', () => {
    useReaderStore.getState().addBookmark({ id: 'bm1', page: 1, label: '', savedAt: '' })
    useReaderStore.getState().addBookmark({ id: 'bm2', page: 2, label: '', savedAt: '' })
    useReaderStore.getState().removeBookmark('bm1')
    expect(useReaderStore.getState().bookmarks).toHaveLength(1)
    expect(useReaderStore.getState().bookmarks[0].id).toBe('bm2')
  })

  it('addNote adds to notes', () => {
    const note = { id: 'n1', page: 3, quote: 'Q', color: 'yellow', createdAt: '' }
    useReaderStore.getState().addNote(note)
    expect(useReaderStore.getState().notes).toHaveLength(1)
  })

  it('removeNote removes by id', () => {
    useReaderStore.getState().addNote({ id: 'n1', page: 1, quote: '', color: '', createdAt: '' })
    useReaderStore.getState().removeNote('n1')
    expect(useReaderStore.getState().notes).toHaveLength(0)
  })

  it('savePosition stores in localStorage per book', () => {
    useReaderStore.getState().setBookId('b1')
    useReaderStore.getState().savePosition(42)
    const raw = localStorage.getItem('bayan_reader_position_b1')
    expect(raw).toBeTruthy()
    const parsed = JSON.parse(raw!)
    expect(parsed.page).toBe(42)
  })

  it('savePosition does nothing without bookId', () => {
    useReaderStore.getState().savePosition(99)
    expect(localStorage.getItem('bayan_reader_position_')).toBeNull()
  })

  it('savePosition keeps separate positions per book', () => {
    useReaderStore.getState().setBookId('b1')
    useReaderStore.getState().savePosition(42)
    useReaderStore.getState().setBookId('b2')
    useReaderStore.getState().savePosition(99)
    expect(useReaderStore.getState().loadPosition('b1')).toBe(42)
    expect(useReaderStore.getState().loadPosition('b2')).toBe(99)
  })

  it('loadPosition returns saved page for same book', () => {
    useReaderStore.getState().setBookId('b1')
    useReaderStore.getState().savePosition(99)
    useReaderStore.getState().setBookId('b1')
    const page = useReaderStore.getState().loadPosition()
    expect(page).toBe(99)
  })

  it('loadPosition returns 1 for different book', () => {
    useReaderStore.getState().setBookId('b1')
    useReaderStore.getState().savePosition(99)
    const page = useReaderStore.getState().loadPosition('b2')
    expect(page).toBe(1)
  })

  it('loadPosition returns 1 when no bookId', () => {
    expect(useReaderStore.getState().loadPosition()).toBe(1)
  })

  it('setLoading and setError work', () => {
    useReaderStore.getState().setLoading(false)
    expect(useReaderStore.getState().loading).toBe(false)
    useReaderStore.getState().setError('err')
    expect(useReaderStore.getState().error).toBe('err')
  })

  it('setBookMeta sets bookMeta', () => {
    const meta = { title: 'B', author: 'A', cover: '', language: 'ar', totalPages: 100, currentPage: 0 }
    useReaderStore.getState().setBookMeta(meta)
    expect(useReaderStore.getState().bookMeta?.title).toBe('B')
  })

  it('setBookmarks replaces bookmarks', () => {
    useReaderStore.getState().setBookmarks([{ id: 'bm1', page: 1, label: '', savedAt: '' }])
    expect(useReaderStore.getState().bookmarks).toHaveLength(1)
  })

  it('setNotes replaces notes', () => {
    useReaderStore.getState().setNotes([{ id: 'n1', page: 1, quote: '', color: '', createdAt: '' }])
    expect(useReaderStore.getState().notes).toHaveLength(1)
  })

  it('loadPosition returns 1 on corrupt JSON', () => {
    localStorage.setItem('bayan_reader_position_b1', '{corrupt}')
    useReaderStore.getState().setBookId('b1')
    expect(useReaderStore.getState().loadPosition()).toBe(1)
  })

  it('loadPosition returns 1 when no position stored', () => {
    useReaderStore.getState().setBookId('b1')
    expect(useReaderStore.getState().loadPosition()).toBe(1)
  })
})
