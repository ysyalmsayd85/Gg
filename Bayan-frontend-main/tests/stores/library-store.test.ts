import { describe, it, expect, beforeEach } from 'vitest'
import { useLibraryStore, TABS } from '@/lib/stores/library-store'

describe('library-store', () => {
  beforeEach(() => {
    useLibraryStore.setState({
      books: [], collections: [], activeTab: 'saved', view: 'grid', sort: 'recent',
      search: '', loading: true, initialized: false,
    })
  })

  it('has only real tabs — the fabricated History tab is gone (T3.3)', () => {
    expect(TABS.map((tab) => tab.id)).toEqual(['saved', 'downloaded', 'recent'])
  })

  it('addBook does not duplicate', () => {
    const book = { id: 'b1', title: 'Book', author: 'A', cover: '', progress: 0, addedAt: '' }
    useLibraryStore.getState().addBook(book)
    useLibraryStore.getState().addBook(book)
    expect(useLibraryStore.getState().books).toHaveLength(1)
  })

  it('addBook prepends new books', () => {
    const b1 = { id: 'b1', title: 'A', author: '', cover: '', progress: 0, addedAt: '' }
    const b2 = { id: 'b2', title: 'B', author: '', cover: '', progress: 0, addedAt: '' }
    useLibraryStore.getState().addBook(b1)
    useLibraryStore.getState().addBook(b2)
    expect(useLibraryStore.getState().books[0].id).toBe('b2')
  })

  it('removeBook removes by id', () => {
    useLibraryStore.getState().addBook({ id: 'b1', title: '', author: '', cover: '', progress: 0, addedAt: '' })
    useLibraryStore.getState().addBook({ id: 'b2', title: '', author: '', cover: '', progress: 0, addedAt: '' })
    useLibraryStore.getState().removeBook('b1')
    expect(useLibraryStore.getState().books).toHaveLength(1)
    expect(useLibraryStore.getState().books[0].id).toBe('b2')
  })

  it('updateBook patches fields', () => {
    useLibraryStore.getState().addBook({ id: 'b1', title: 'Old', author: '', cover: '', progress: 10, addedAt: '' })
    useLibraryStore.getState().updateBook('b1', { title: 'New', progress: 50 })
    expect(useLibraryStore.getState().books[0].title).toBe('New')
    expect(useLibraryStore.getState().books[0].progress).toBe(50)
  })

  it('addCollection adds to collections', () => {
    useLibraryStore.getState().addCollection({ id: 'c1', name: 'Favs', bookCount: 0, covers: [] })
    expect(useLibraryStore.getState().collections).toHaveLength(1)
  })

  it('removeCollection removes by id', () => {
    useLibraryStore.getState().addCollection({ id: 'c1', name: 'A', bookCount: 0, covers: [] })
    useLibraryStore.getState().addCollection({ id: 'c2', name: 'B', bookCount: 0, covers: [] })
    useLibraryStore.getState().removeCollection('c1')
    expect(useLibraryStore.getState().collections).toHaveLength(1)
  })

  it('addToCollection increments bookCount and adds cover', () => {
    useLibraryStore.getState().addCollection({ id: 'c1', name: 'C', bookCount: 0, covers: [] })
    useLibraryStore.getState().addToCollection('c1', { id: 'b1', title: 'B', author: '', cover: 'cover1', progress: 0, addedAt: '' })
    const c = useLibraryStore.getState().collections[0]
    expect(c.bookCount).toBe(1)
    expect(c.covers[0]).toBe('cover1')
  })

  it('setActiveTab, setView, setSort update state', () => {
    useLibraryStore.getState().setActiveTab('history')
    expect(useLibraryStore.getState().activeTab).toBe('history')
    useLibraryStore.getState().setView('list')
    expect(useLibraryStore.getState().view).toBe('list')
    useLibraryStore.getState().setSort('title')
    expect(useLibraryStore.getState().sort).toBe('title')
  })

  it('setSearch and initialized work', () => {
    useLibraryStore.getState().setSearch('test')
    expect(useLibraryStore.getState().search).toBe('test')
    useLibraryStore.getState().setInitialized(true)
    expect(useLibraryStore.getState().initialized).toBe(true)
  })

  it('updateCollection patches collection fields', () => {
    useLibraryStore.getState().addCollection({ id: 'c1', name: 'Old', bookCount: 0, covers: [] })
    useLibraryStore.getState().updateCollection('c1', { name: 'New', bookCount: 5 })
    const c = useLibraryStore.getState().collections[0]
    expect(c.name).toBe('New')
    expect(c.bookCount).toBe(5)
  })

  it('removeFromCollection decrements count and removes the removed book cover', () => {
    useLibraryStore.getState().addCollection({ id: 'c1', name: 'C', bookCount: 2, covers: ['c1', 'c2'], books: [{ id: 'b1', title: 'B', author: '', cover: 'c1', progress: 0, addedAt: '' }, { id: 'b2', title: 'B2', author: '', cover: 'c2', progress: 0, addedAt: '' }] })
    useLibraryStore.getState().removeFromCollection('c1', 'b1')
    const c = useLibraryStore.getState().collections[0]
    expect(c.bookCount).toBe(1)
    expect(c.books).toHaveLength(1)
    expect(c.books![0].id).toBe('b2')
    expect(c.covers).toEqual(['c2'])
  })

  it('removeFromCollection removes the correct cover when it is not first', () => {
    // addToCollection prepends covers, so b2's cover sits at index 0
    useLibraryStore.getState().addCollection({ id: 'c1', name: 'C', bookCount: 2, covers: ['cover-b2', 'cover-b1'], books: [{ id: 'b1', title: 'B', author: '', cover: 'cover-b1', progress: 0, addedAt: '' }, { id: 'b2', title: 'B2', author: '', cover: 'cover-b2', progress: 0, addedAt: '' }] })
    useLibraryStore.getState().removeFromCollection('c1', 'b2')
    const c = useLibraryStore.getState().collections[0]
    expect(c.bookCount).toBe(1)
    expect(c.covers).toEqual(['cover-b1'])
  })

  it('removeFromCollection keeps covers untouched when book list is missing', () => {
    useLibraryStore.getState().addCollection({ id: 'c1', name: 'C', bookCount: 1, covers: ['c1'] })
    useLibraryStore.getState().removeFromCollection('c1', 'unknown')
    const c = useLibraryStore.getState().collections[0]
    expect(c.bookCount).toBe(0)
    expect(c.covers).toEqual(['c1'])
  })

  it('setBooks and setCollections update state', () => {
    useLibraryStore.getState().setBooks([{ id: 'b1', title: 'B', author: 'A', cover: '', progress: 0, addedAt: '' }])
    expect(useLibraryStore.getState().books).toHaveLength(1)
    useLibraryStore.getState().setCollections([{ id: 'c1', name: 'C', bookCount: 0, covers: [] }])
    expect(useLibraryStore.getState().collections).toHaveLength(1)
  })

  it('setLoading updates loading', () => {
    useLibraryStore.getState().setLoading(false)
    expect(useLibraryStore.getState().loading).toBe(false)
  })
})
