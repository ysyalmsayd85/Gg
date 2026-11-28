import { describe, it, expect, vi, beforeEach } from 'vitest'
import { libraryApi } from '@/lib/api/library'
import { getContract } from '@/lib/api/contracts'
import apiClient from '@/lib/api/client'
import { isFeatureEnabled } from '@/lib/feature-flags'

// FP-2.5: BP-2 download metadata contract. The backend may attach
// `downloaded` / `file_size_mb` / `content_format` / `updated_at` to saved
// books and recently-viewed entries. Asserted without a live backend (shared
// axios client mocked): locks the URL/method and the frontend passthrough
// mapping, plus the backward-compatible default when the fields are absent
// (IndexedDB remains the download source of truth until BP-2 ships).

vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

vi.mock('@/lib/feature-flags', () => ({
  isFeatureEnabled: vi.fn(),
  FEATURE_FLAGS: {},
}))

describe('library downloads contract (FP-2.5)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isFeatureEnabled).mockReturnValue(false)
  })

  it('registry declares the DOWNLOADS endpoints', () => {
    const contract = getContract('DOWNLOADS')
    expect(contract).toBeDefined()
    expect(contract!.status).toBe('pending')
    for (const path of ['/users/me/saved-books', '/users/me/recently-viewed', '/books/{id}/download']) {
      expect(contract!.endpoints).toContainEqual(
        expect.objectContaining({ method: 'get', path }),
      )
    }
    expect(contract!.expected).toContain('downloaded')
    expect(contract!.expected).toContain('file_size_mb')
    expect(contract!.expected).toContain('content_format')
  })

  it('getSavedBooks maps BP-2 download fields through to LibraryBook', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        books: [{
          id: 'b1',
          title: 'كتاب',
          author: 'مؤلف',
          downloaded: true,
          file_size_mb: 4.2,
          content_format: 'pdf',
          updated_at: '2026-08-01T10:00:00Z',
        }],
        total: 1,
      },
    })

    const [result] = await libraryApi.getSavedBooks()

    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith('/users/me/saved-books')
    expect(result).toMatchObject({
      id: 'b1',
      downloaded: true,
      size: '4.2 MB',
      format: 'pdf',
      updatedAt: '2026-08-01T10:00:00Z',
    })
  })

  it('getSavedBooks keeps a downloaded:false default when BP-2 fields are absent', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { books: [{ id: 'b1', title: 'كتاب', author: 'مؤلف' }], total: 1 },
    })

    const [result] = await libraryApi.getSavedBooks()

    expect(result.downloaded).toBe(false)
    expect(result.size).toBeUndefined()
    expect(result.format).toBeUndefined()
    expect(result.updatedAt).toBeUndefined()
  })

  it('getRecentlyViewed maps BP-2 download fields through to LibraryBook', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        books: [{
          id: 'b2',
          title: 'حديث',
          author: 'مؤلفة',
          downloaded: true,
          file_size_mb: 1.5,
          content_format: 'epub',
          updated_at: '2026-08-02T10:00:00Z',
        }],
      },
    })

    const [result] = await libraryApi.getRecentlyViewed()

    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith('/users/me/recently-viewed')
    expect(result).toMatchObject({
      id: 'b2',
      downloaded: true,
      size: '1.5 MB',
      format: 'epub',
      updatedAt: '2026-08-02T10:00:00Z',
    })
  })

  it('getRecentlyViewed defaults downloaded to false when the field is absent', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { books: [{ id: 'b2', title: 'حديث', author: 'مؤلفة' }] },
    })

    const [result] = await libraryApi.getRecentlyViewed()

    expect(result.downloaded).toBe(false)
  })

  it('download metadata does not force a reading-progress lookup', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        books: [{ id: 'b1', title: 'كتاب', author: 'مؤلف', downloaded: true, file_size_mb: 4.2, content_format: 'pdf' }],
        total: 1,
      },
    })
    await libraryApi.getSavedBooks()
    // flag is off → only the saved-books GET happens
    expect(vi.mocked(apiClient.get)).toHaveBeenCalledTimes(1)
  })
})