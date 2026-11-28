import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useReadingSync, resolveStartPosition, computePercent } from '@/lib/hooks/use-reading-sync'
import { useReaderStore } from '@/lib/stores/reader-store'
import { readingProgressApi } from '@/lib/api/reading-progress'
import { isFeatureEnabled } from '@/lib/feature-flags'
import { getAllPendingProgress, stagePendingProgress, removePendingProgress } from '@/lib/db/indexed-db'

vi.mock('@/lib/api/reading-progress', () => ({
  readingProgressApi: { put: vi.fn(), get: vi.fn(), getAll: vi.fn() },
}))

vi.mock('@/lib/feature-flags', () => ({
  isFeatureEnabled: vi.fn(),
  FEATURE_FLAGS: {},
}))

// Stage 5.5: the pending queue now lives in IndexedDB. Real IDB calls hang
// under fake timers, so swap the module for an in-memory store.
vi.mock('@/lib/db/indexed-db', () => ({
  getAllPendingProgress: vi.fn(),
  clearAllPendingProgress: vi.fn(),
  stagePendingProgress: vi.fn(),
  removePendingProgress: vi.fn(),
}))

const pendingQueue = new Map<
  string,
  { id: string; page: number; total_pages?: number | null; percent?: number; updated_at: string }
>()

function mockPendingQueue() {
  vi.mocked(getAllPendingProgress).mockImplementation(async () => Array.from(pendingQueue.values()))
  vi.mocked(stagePendingProgress).mockImplementation(async (r) => { pendingQueue.set(r.id, r) })
  vi.mocked(removePendingProgress).mockImplementation(async (id) => { pendingQueue.delete(id) })
}

const POSITION_KEY = 'bayan_reader_position_1'

function seedLocalPosition(page: number, timestamp: number) {
  localStorage.setItem(POSITION_KEY, JSON.stringify({ page, timestamp }))
}

describe('computePercent', () => {
  it('computes rounded percent of pages read', () => {
    expect(computePercent(4, 10)).toBe(40)
    expect(computePercent(1, 3)).toBe(33)
  })

  it('clamps to 100 when past the last page', () => {
    expect(computePercent(120, 100)).toBe(100)
  })

  it('returns undefined without usable total', () => {
    expect(computePercent(5, 0)).toBeUndefined()
    expect(computePercent(5, null)).toBeUndefined()
  })
})

describe('resolveStartPosition', () => {
  const serverRecord = (page: number, updated_at: string) => ({
    book_id: '1',
    page,
    updated_at,
  })

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    useReaderStore.setState({ bookId: null, bookMeta: null })
  })

  it('returns null and skips the lookup when the flag is off', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(false)
    const result = await resolveStartPosition('1')
    expect(result).toBeNull()
    expect(readingProgressApi.get).not.toHaveBeenCalled()
  })

  it('adopts the server position when none exists locally', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    vi.mocked(readingProgressApi.get).mockResolvedValue(serverRecord(40, '2026-01-01T00:00:00Z'))

    const result = await resolveStartPosition('1')

    expect(result).toBe(40)
    expect(readingProgressApi.get).toHaveBeenCalledWith('1')
    expect(JSON.parse(localStorage.getItem(POSITION_KEY)!).page).toBe(40)
  })

  it('keeps the local position when it is newer than the server record', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    seedLocalPosition(3, Date.parse('2026-02-01T00:00:00Z'))
    vi.mocked(readingProgressApi.get).mockResolvedValue(serverRecord(40, '2026-01-01T00:00:00Z'))

    const result = await resolveStartPosition('1')

    expect(result).toBeNull()
    expect(JSON.parse(localStorage.getItem(POSITION_KEY)!).page).toBe(3)
  })

  it('adopts the server position when the server record is newer', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    seedLocalPosition(3, Date.parse('2026-01-01T00:00:00Z'))
    vi.mocked(readingProgressApi.get).mockResolvedValue(serverRecord(8, '2026-02-01T00:00:00Z'))

    const result = await resolveStartPosition('1')

    expect(result).toBe(8)
    expect(JSON.parse(localStorage.getItem(POSITION_KEY)!).page).toBe(8)
  })

  it('returns null when the server lookup fails', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    vi.mocked(readingProgressApi.get).mockRejectedValue(new Error('offline'))

    await expect(resolveStartPosition('1')).resolves.toBeNull()
  })

  it('clamps the adopted page to maxPage', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    vi.mocked(readingProgressApi.get).mockResolvedValue(serverRecord(99, '2026-01-01T00:00:00Z'))

    await expect(resolveStartPosition('1', 10)).resolves.toBe(10)
  })
})

describe('useReadingSync', () => {
  function setMeta(currentPage: number, totalPages = 10) {
    act(() => {
      useReaderStore.setState({
        bookId: '1',
        bookMeta: { title: 'B', author: 'A', currentPage, totalPages },
      })
    })
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    localStorage.clear()
    pendingQueue.clear()
    mockPendingQueue()
    vi.useFakeTimers()
    useReaderStore.setState({ bookId: null, bookMeta: null })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('never syncs when the flag is off', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(false)
    const { result } = renderHook(() => useReadingSync())
    setMeta(4)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
      await result.current.flush()
    })

    expect(readingProgressApi.put).not.toHaveBeenCalled()
  })

  it('debounces a progress push after the page changes', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    vi.mocked(readingProgressApi.put).mockResolvedValue({
      book_id: '1', page: 4, updated_at: '',
    })
    const { result } = renderHook(() => useReadingSync())

    act(() => {
      useReaderStore.setState({ bookId: '1' })
    })
    setMeta(4)
    expect(readingProgressApi.put).not.toHaveBeenCalled()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
    await act(async () => { await result.current.flush() })

    expect(readingProgressApi.put).toHaveBeenCalledTimes(1)
    expect(readingProgressApi.put).toHaveBeenCalledWith('1', {
      page: 4,
      total_pages: 10,
      percent: 40,
    })
  })

  it('pushes again when the page changes further', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    vi.mocked(readingProgressApi.put).mockResolvedValue({
      book_id: '1', page: 4, updated_at: '',
    })
    const { result } = renderHook(() => useReadingSync())

    act(() => {
      useReaderStore.setState({ bookId: '1' })
    })
    setMeta(4)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
    await act(async () => { await result.current.flush() })

    setMeta(8)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
    await act(async () => { await result.current.flush() })

    expect(readingProgressApi.put).toHaveBeenCalledTimes(2)
    expect(vi.mocked(readingProgressApi.put).mock.calls[1]).toEqual([
      '1',
      { page: 8, total_pages: 10, percent: 80 },
    ])
  })

  it('flushes immediately when the tab becomes hidden', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    vi.mocked(readingProgressApi.put).mockResolvedValue({
      book_id: '1', page: 4, updated_at: '',
    })
    renderHook(() => useReadingSync())

    act(() => {
      useReaderStore.setState({ bookId: '1' })
    })
    setMeta(4)

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
      await vi.advanceTimersByTimeAsync(0)
    })
    // restore jsdom default
    delete (document as unknown as { visibilityState?: string }).visibilityState

    expect(readingProgressApi.put).toHaveBeenCalledWith('1', {
      page: 4,
      total_pages: 10,
      percent: 40,
    })
  })

  it('retries a failed push on the next flush', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    vi.mocked(readingProgressApi.put)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ book_id: '1', page: 4, updated_at: '' })
    const { result } = renderHook(() => useReadingSync())

    act(() => {
      useReaderStore.setState({ bookId: '1' })
    })
    setMeta(4)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
    expect(readingProgressApi.put).toHaveBeenCalledTimes(1)

    await act(async () => { await result.current.flush() })
    expect(readingProgressApi.put).toHaveBeenCalledTimes(2)
  })

  it('does not re-push an already synced page on unmount', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    vi.mocked(readingProgressApi.put).mockResolvedValue({
      book_id: '1', page: 4, updated_at: '',
    })
    const { result, unmount } = renderHook(() => useReadingSync())

    act(() => {
      useReaderStore.setState({ bookId: '1' })
    })
    setMeta(4)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
    await act(async () => { await result.current.flush() })
    expect(readingProgressApi.put).toHaveBeenCalledTimes(1)

    unmount()
    await act(async () => { await Promise.resolve() })
    expect(readingProgressApi.put).toHaveBeenCalledTimes(1)
  })

  // FP-2.4: offline queue (Stage 5.5 — staged in IndexedDB for SW sync)
  it('stages a failed push and replays it via the online event', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    vi.mocked(readingProgressApi.put)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ book_id: '1', page: 6, updated_at: '' })
    renderHook(() => useReadingSync())

    act(() => {
      useReaderStore.setState({ bookId: '1' })
    })
    setMeta(6)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
    expect(readingProgressApi.put).toHaveBeenCalledTimes(1)

    const staged = Array.from(pendingQueue.values())
    expect(staged.find((r) => r.id === '1')?.page).toBe(6)

    await act(async () => {
      window.dispatchEvent(new Event('online'))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(readingProgressApi.put).toHaveBeenCalledTimes(2)
    expect(pendingQueue.size).toBe(0)
  })

  it('recovers staged progress left by a previous session on mount', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    pendingQueue.set('1', {
      id: '1',
      page: 3,
      total_pages: 10,
      percent: 30,
      updated_at: '2026-01-01T00:00:00Z',
    })
    vi.mocked(readingProgressApi.put).mockResolvedValue({ book_id: '1', page: 3, updated_at: '' })
    renderHook(() => useReadingSync())

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(readingProgressApi.put).toHaveBeenCalledTimes(1)
    expect(readingProgressApi.put).toHaveBeenCalledWith('1', {
      page: 3,
      total_pages: 10,
      percent: 30,
    })
    expect(pendingQueue.size).toBe(0)
  })

  it('keeps the staged record when the replay still fails', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    pendingQueue.set('1', {
      id: '1',
      page: 9,
      total_pages: 10,
      percent: 90,
      updated_at: '2026-01-01T00:00:00Z',
    })
    vi.mocked(readingProgressApi.put).mockRejectedValue(new Error('still offline'))
    renderHook(() => useReadingSync())

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(readingProgressApi.put).toHaveBeenCalledTimes(1)
    expect(pendingQueue.get('1')?.page).toBe(9)
  })

  it('stamps the short-lived token expiry when staging (R13)', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    const { setTokens, clearTokens } = await import('@/lib/api/client')
    const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/g, '').replace(/\+/g, '-').replace(/\//g, '_')
    const exp = Math.floor(Date.now() / 1000) + 900
    const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: '1', exp })}.sig`
    setTokens(token, 'refresh-token')
    vi.mocked(readingProgressApi.put).mockRejectedValue(new Error('offline'))
    renderHook(() => useReadingSync())

    act(() => {
      useReaderStore.setState({ bookId: '1' })
    })
    setMeta(6)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })

    const staged = Array.from(pendingQueue.values()).find((r) => r.id === '1')
    expect(staged?.accessToken).toBe(token)
    expect(staged?.accessTokenExpiresAt).toBe(exp)
    expect(staged).not.toHaveProperty('refreshToken')
    clearTokens()
  })
})
