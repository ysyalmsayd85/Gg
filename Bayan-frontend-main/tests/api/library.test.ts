import { describe, it, expect, vi, beforeEach } from 'vitest'
import { libraryApi } from '@/lib/api/library'
import apiClient from '@/lib/api/client'
import { isFeatureEnabled } from '@/lib/feature-flags'

vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

vi.mock('@/lib/feature-flags', () => ({
  isFeatureEnabled: vi.fn(),
  FEATURE_FLAGS: {},
}))

describe('libraryApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isFeatureEnabled).mockReturnValue(false)
  })

  it('getSavedBooks returns book list', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { books: [{ id: 'b1', title: 'Book' }], total: 1 } })
    const result = await libraryApi.getSavedBooks()
    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith('/users/me/saved-books')
    expect(result).toHaveLength(1)
  })

  it('getSavedBooks passes through a server-provided progress field', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { books: [{ id: 'b1', title: 'Book', progress: 55 }], total: 1 },
    })
    const result = await libraryApi.getSavedBooks()
    expect(result[0].progress).toBe(55)
  })

  it('getSavedBooks does not consult reading progress when the flag is off', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { books: [{ id: 'b1', title: 'Book' }], total: 1 } })
    await libraryApi.getSavedBooks()
    expect(vi.mocked(apiClient.get)).toHaveBeenCalledTimes(1)
  })

  it('getSavedBooks merges reading progress into books when the flag is on', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: { books: [
        { id: 'b1', title: 'Book A' },
        { id: 'b2', title: 'Book B' },
      ], total: 2 } })
      .mockResolvedValueOnce({ data: { records: [
        { book_id: 'b1', page: 4, percent: 40, updated_at: '' },
      ] } })
    const result = await libraryApi.getSavedBooks()
    expect(result[0].progress).toBe(40)
    expect(result[1].progress).toBeUndefined()
  })

  it('getSavedBooks keeps books unchanged when the progress lookup fails', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: { books: [{ id: 'b1', title: 'Book A' }], total: 1 } })
      .mockRejectedValue(new Error('progress endpoint down'))
    const result = await libraryApi.getSavedBooks()
    expect(result).toHaveLength(1)
    expect(result[0].progress).toBeUndefined()
  })

  it('saveBook calls POST', async () => {
    await libraryApi.saveBook('b1')
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/users/me/saved-books/b1')
  })

  it('unsaveBook calls DELETE', async () => {
    await libraryApi.unsaveBook('b1')
    expect(vi.mocked(apiClient.delete)).toHaveBeenCalledWith('/users/me/saved-books/b1')
  })

  it('getCollections calls GET', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { collections: [{ id: 'c1', name: 'Favs', bookCount: 0, covers: [] }], total: 1 } })
    const result = await libraryApi.getCollections()
    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith('/users/me/collections')
    expect(result).toHaveLength(1)
  })

  it('createCollection calls POST', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'c2', name: 'New', bookCount: 0, covers: [] } })
    const result = await libraryApi.createCollection({ name: 'New' })
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/users/me/collections', { name: 'New' })
    expect(result.name).toBe('New')
  })

  it('updateCollection calls PUT', async () => {
    vi.mocked(apiClient.put).mockResolvedValue({ data: { id: 'c1', name: 'Updated', bookCount: 0, covers: [] } })
    await libraryApi.updateCollection('c1', { name: 'Updated' })
    expect(vi.mocked(apiClient.put)).toHaveBeenCalledWith('/users/me/collections/c1', { name: 'Updated' })
  })

  it('deleteCollection calls DELETE', async () => {
    await libraryApi.deleteCollection('c1')
    expect(vi.mocked(apiClient.delete)).toHaveBeenCalledWith('/users/me/collections/c1')
  })

  it('addBookToCollection calls POST with book_id', async () => {
    await libraryApi.addBookToCollection('c1', 'b1')
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/users/me/collections/c1/books', { book_id: 'b1' })
  })

  it('removeBookFromCollection calls DELETE', async () => {
    await libraryApi.removeBookFromCollection('c1', 'b1')
    expect(vi.mocked(apiClient.delete)).toHaveBeenCalledWith('/users/me/collections/c1/books/b1')
  })

  it('getRecentlyViewed returns books', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { books: [{ id: 'b2', title: 'Recent' }] } })
    const result = await libraryApi.getRecentlyViewed()
    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith('/users/me/recently-viewed')
    expect(result).toHaveLength(1)
  })

  it('addRecentlyViewed calls POST', async () => {
    await libraryApi.addRecentlyViewed('b1')
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/users/me/recently-viewed', { book_id: 'b1' })
  })
})
