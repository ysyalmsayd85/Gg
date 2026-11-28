import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { AddToCollectionModal } from '@/components/library/add-to-collection-modal'
import type { Collection } from '@/components/library/types'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    language: 'en',
    direction: 'ltr',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const mockStore = {
  addToCollection: vi.fn(),
  removeFromCollection: vi.fn(),
  addCollection: vi.fn(),
  removeCollection: vi.fn(),
}

vi.mock('@/lib/stores/library-store', () => ({
  useLibraryStore: Object.assign(
    (sel?: any) => (sel ? sel(mockStore) : mockStore),
    { getState: () => mockStore },
  ),
}))

const mockGetCollections = vi.fn()
const mockAddBook = vi.fn()
const mockRemoveBook = vi.fn()
const mockCreateCollection = vi.fn()

vi.mock('@/lib/api/library', () => ({
  libraryApi: {
    getCollections: (...args: any[]) => mockGetCollections(...args),
    addBookToCollection: (...args: any[]) => mockAddBook(...args),
    removeBookFromCollection: (...args: any[]) => mockRemoveBook(...args),
    createCollection: (...args: any[]) => mockCreateCollection(...args),
  },
}))

const mockDbGetAll = vi.fn()
const mockDbGetColBooks = vi.fn()
const mockDbAddBook = vi.fn()
const mockDbRemoveBook = vi.fn()
const mockDbSaveCollection = vi.fn()

vi.mock('@/lib/db/indexed-db', () => ({
  getAllCollections: (...args: any[]) => mockDbGetAll(...args),
  getCollectionBooks: (...args: any[]) => mockDbGetColBooks(...args),
  addBookToCollection: (...args: any[]) => mockDbAddBook(...args),
  removeBookFromCollection: (...args: any[]) => mockDbRemoveBook(...args),
  saveCollection: (...args: any[]) => mockDbSaveCollection(...args),
}))

const book = {
  id: '42',
  title: 'Test Book',
  author: 'Author',
  cover: '/cover.jpg',
}

const makeCollection = (id: string, name: string): Collection => ({
  id,
  name,
  covers: [],
  bookCount: 0,
  books: [],
})

describe('AddToCollectionModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetCollections.mockResolvedValue([
      makeCollection('c1', 'Hadith'),
      makeCollection('c2', 'Seerah'),
    ])
    mockDbGetColBooks.mockResolvedValue([])
    mockAddBook.mockResolvedValue(undefined)
    mockRemoveBook.mockResolvedValue(undefined)
    mockCreateCollection.mockImplementation(async ({ name }: { name: string }) =>
      makeCollection('srv-1', name),
    )
    mockDbSaveCollection.mockResolvedValue(undefined)
  })

  it('renders nothing when closed', () => {
    const { container } = render(<AddToCollectionModal open={false} book={book} onClose={vi.fn()} />)
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })

  it('lists collections with their membership state', async () => {
    render(<AddToCollectionModal open book={book} onClose={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByText('Hadith')).toBeTruthy()
    })
    expect(screen.getByText('Seerah')).toBeTruthy()
    // No membership data anywhere → both unchecked.
    expect(screen.getByRole('checkbox', { name: 'Hadith' }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('checkbox', { name: 'Seerah' }).getAttribute('aria-checked')).toBe('false')
  })

  it('marks a collection as checked when the book is already inside it', async () => {
    mockGetCollections.mockResolvedValue([makeCollection('c1', 'Hadith')])
    mockDbGetColBooks.mockResolvedValue([{ id: '42', title: 'Test Book', author: 'Author', cover: '' }])

    render(<AddToCollectionModal open book={book} onClose={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Hadith' }).getAttribute('aria-checked')).toBe('true')
    })
  })

  it('adds the book to a collection on toggle (db + API + store)', async () => {
    render(<AddToCollectionModal open book={book} onClose={vi.fn()} />)

    const row = await waitFor(() => screen.getByRole('checkbox', { name: 'Hadith' }))
    fireEvent.click(row)

    await waitFor(() => {
      expect(mockAddBook).toHaveBeenCalledWith('c1', '42')
    })
    expect(mockDbAddBook).toHaveBeenCalledWith('c1', '42')
    expect(mockStore.addToCollection).toHaveBeenCalledWith(
      'c1',
      expect.objectContaining({ id: '42' }),
    )
    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Hadith' }).getAttribute('aria-checked')).toBe('true')
    })
    expect(mockRemoveBook).not.toHaveBeenCalled()
  })

  it('removes the book when toggling a member collection', async () => {
    mockGetCollections.mockResolvedValue([makeCollection('c1', 'Hadith')])
    mockDbGetColBooks.mockResolvedValue([{ id: '42', title: 'Test Book', author: 'Author', cover: '' }])

    render(<AddToCollectionModal open book={book} onClose={vi.fn()} />)

    const row = await waitFor(() => screen.getByRole('checkbox', { name: 'Hadith' }))
    fireEvent.click(row)

    await waitFor(() => {
      expect(mockRemoveBook).toHaveBeenCalledWith('c1', '42')
    })
    expect(mockStore.removeFromCollection).toHaveBeenCalledWith('c1', '42')
    expect(mockAddBook).not.toHaveBeenCalled()
  })

  it('rolls back the optimistic flip and shows an error when the API write fails', async () => {
    mockAddBook.mockRejectedValue(new Error('network down'))

    render(<AddToCollectionModal open book={book} onClose={vi.fn()} />)

    const row = await waitFor(() => screen.getByRole('checkbox', { name: 'Hadith' }))
    fireEvent.click(row)

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy()
    })
    expect(screen.getByRole('alert').textContent).toBe('library.collection_update_error')
    expect(screen.getByRole('checkbox', { name: 'Hadith' }).getAttribute('aria-checked')).toBe('false')
    expect(mockStore.removeFromCollection).toHaveBeenCalled()
  })

  it('creates a new collection inline and adds the book to it', async () => {
    render(<AddToCollectionModal open book={book} onClose={vi.fn()} />)

    const input = await waitFor(() => screen.getByLabelText('library.new_collection_name'))
    fireEvent.change(input, { target: { value: 'Tafsir' } })
    fireEvent.click(screen.getByRole('button', { name: /library.create_and_add/ }))

    await waitFor(() => {
      expect(mockCreateCollection).toHaveBeenCalledWith({ name: 'Tafsir' })
    })
    await waitFor(() => {
      expect(mockAddBook).toHaveBeenCalled()
    })
    expect(mockStore.addCollection).toHaveBeenCalled()
    expect(mockDbSaveCollection).toHaveBeenCalled()

    // The new collection appears in the list, checked.
    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Tafsir' }).getAttribute('aria-checked')).toBe('true')
    })
  })

  it('regression: persists a sentinel create with the SERVER collection id, not col-<timestamp> (1.2)', async () => {
    render(<AddToCollectionModal open book={book} onClose={vi.fn()} />)

    const input = await waitFor(() => screen.getByLabelText('library.new_collection_name'))
    fireEvent.change(input, { target: { value: 'Tafsir' } })
    fireEvent.click(screen.getByRole('button', { name: /library.create_and_add/ }))

    await waitFor(() => {
      expect(mockAddBook).toHaveBeenCalled()
    })

    // createCollection stub resolves { id: 'srv-1', ... } → every write must use
    // 'srv-1' (the backend id), never the local temporary `col-<timestamp>` id.
    const apiAdd = mockAddBook.mock.calls[0]
    const dbAdd = mockDbAddBook.mock.calls[0]
    expect(apiAdd[0]).toBe('srv-1')
    expect(apiAdd[1]).toBe('42')
    expect(dbAdd[0]).toBe('srv-1')
    expect(dbAdd[1]).toBe('42')

    // The local collection persisted to IndexedDB carries the server id.
    const saved = mockDbSaveCollection.mock.calls[0][0]
    expect(saved.id).toBe('srv-1')
    expect(saved.id).not.toMatch(/^col-/)

    // The store clone replaced the temp collection with the server-id one.
    expect(mockStore.removeCollection).toHaveBeenCalledWith(expect.stringMatching(/^col-/))
    expect(mockStore.addCollection).toHaveBeenCalledWith(expect.objectContaining({ id: 'srv-1' }))
    expect(mockStore.addToCollection).toHaveBeenCalledWith(
      'srv-1',
      expect.objectContaining({ id: '42' }),
    )
  })

  it('rolls back creation and shows an error when creating fails', async () => {
    mockCreateCollection.mockRejectedValue(new Error('boom'))

    render(<AddToCollectionModal open book={book} onClose={vi.fn()} />)

    const input = await waitFor(() => screen.getByLabelText('library.new_collection_name'))
    fireEvent.change(input, { target: { value: 'Broken' } })
    fireEvent.click(screen.getByRole('button', { name: /library.create_and_add/ }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy()
    })
    await waitFor(() => {
      expect(screen.queryByRole('checkbox', { name: 'Broken' })).toBeNull()
    })
    expect(mockStore.removeCollection).toHaveBeenCalled()
    expect(mockAddBook).not.toHaveBeenCalled()
  })
})
