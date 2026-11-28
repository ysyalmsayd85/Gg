import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useRequests } from '@/lib/hooks/use-requests'

const mockStore = {
  requests: [],
  total: 0,
  loading: false,
  initialized: false,
  error: null,
  setRequests: vi.fn(),
  setLoading: vi.fn(),
  setInitialized: vi.fn(),
  setError: vi.fn(),
  addRequest: vi.fn(),
  removeRequest: vi.fn(),
}

vi.mock('@/lib/stores/request-store', () => ({
  useRequestStore: Object.assign(
    (sel?: any) => sel ? sel(mockStore) : mockStore,
    { getState: () => mockStore, setState: vi.fn((s: any) => Object.assign(mockStore, s)), subscribe: () => () => {}, destroy: () => {} },
  ),
}))

const mockGetRequests = vi.fn()
const mockCreateRequest = vi.fn()
const mockDeleteRequest = vi.fn()

vi.mock('@/lib/api/requests', () => ({
  requestsApi: {
    getRequests: (...args: any[]) => mockGetRequests(...args),
    createRequest: (...args: any[]) => mockCreateRequest(...args),
    deleteRequest: (...args: any[]) => mockDeleteRequest(...args),
  },
}))

describe('useRequests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockStore.requests = []
    mockStore.total = 0
    mockStore.loading = false
    mockStore.initialized = false
    mockStore.error = null
    mockGetRequests.mockResolvedValue({ requests: [], total: 0 })
  })

  it('loads requests on mount if not initialized', async () => {
    mockGetRequests.mockResolvedValue({
      requests: [{ request_id: 'r1', title: 'Book', status: 'pending', is_new: true, created_at: '' }],
      total: 1,
    })

    renderHook(() => useRequests())

    await vi.waitFor(() => {
      expect(mockGetRequests).toHaveBeenCalled()
    })
    expect(mockStore.setRequests).toHaveBeenCalled()
  })

  it('does not reload if already initialized', () => {
    mockStore.initialized = true

    renderHook(() => useRequests())

    expect(mockGetRequests).not.toHaveBeenCalled()
  })

  it('createRequest calls API and adds to store', async () => {
    mockCreateRequest.mockResolvedValue({ request_id: 'r2', title: 'New', status: 'pending', is_new: true, created_at: '' })
    mockStore.initialized = true

    const { result } = renderHook(() => useRequests())

    await result.current.createRequest({ title: 'New' })

    expect(mockCreateRequest).toHaveBeenCalledWith({ title: 'New' })
    expect(mockStore.addRequest).toHaveBeenCalled()
  })

  it('cancelRequest calls API and removes from store', async () => {
    mockDeleteRequest.mockResolvedValue(undefined)
    mockStore.initialized = true

    const { result } = renderHook(() => useRequests())

    await result.current.cancelRequest('r1')

    expect(mockDeleteRequest).toHaveBeenCalledWith('r1')
    expect(mockStore.removeRequest).toHaveBeenCalledWith('r1')
  })

  it('sets error on API failure', async () => {
    mockGetRequests.mockRejectedValue(new Error('Failed'))

    renderHook(() => useRequests())

    await vi.waitFor(() => {
      expect(mockStore.setError).toHaveBeenCalledWith('Failed')
    })
  })

  it('retry clears error, sets loading and re-enables the initial load', () => {
    mockStore.initialized = true

    const { result } = renderHook(() => useRequests())

    result.current.retry()

    expect(mockStore.setError).toHaveBeenCalledWith(null)
    expect(mockStore.setLoading).toHaveBeenCalledWith(true)
    expect(mockStore.setInitialized).toHaveBeenCalledWith(false)
  })
})
