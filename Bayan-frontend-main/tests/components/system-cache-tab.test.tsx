import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api/admin-system', () => ({
  adminSystemApi: { getCacheInfo: vi.fn(), flushCache: vi.fn(), flushCachePattern: vi.fn() },
}))

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SystemCacheTab } from '@/components/admin/system-cache-tab'
import { adminSystemApi } from '@/lib/api/admin-system'
import { createTabTest } from './admin-tab-test-utils.tsx'

const t = (key: string) => key

const mockCacheInfo = {
  keys_total: 1500, memory_used_human: '128.5 MB', hit_rate: 0.95,
  top_keys: [{ key: 'books:all', ttl: 300, size: 1024 }],
}

createTabTest({
  name: 'SystemCacheTab',
  Component: SystemCacheTab,
  props: { t, language: 'en' },
  mockResolved: () => { vi.mocked(adminSystemApi.getCacheInfo).mockResolvedValue(mockCacheInfo) },
  mockPending: () => { vi.mocked(adminSystemApi.getCacheInfo).mockReturnValue(new Promise(() => {})) },
  mockRejected: () => { vi.mocked(adminSystemApi.getCacheInfo).mockRejectedValue(new Error('fail')) },
  assertLoaded: async () => {
    expect(await screen.findByText('1,500')).toBeInTheDocument()
    expect(screen.getByText('128.5 MB')).toBeInTheDocument()
  },
  errorKey: 'admin.failed_to_load_cache',
})

describe('SystemCacheTab flush-pattern confirmation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(adminSystemApi.getCacheInfo).mockResolvedValue(mockCacheInfo)
  })

  it('requires confirmation before flushing by pattern', async () => {
    vi.mocked(adminSystemApi.flushCachePattern).mockResolvedValue({ success: true, message: 'flushed' } as any)

    render(<SystemCacheTab t={t} language="en" />)
    await screen.findByText('1,500')

    const input = screen.getByPlaceholderText('admin.pattern_placeholder')
    fireEvent.change(input, { target: { value: 'books:*' } })

    // Clicking Flush must only open the confirmation dialog.
    fireEvent.click(screen.getByRole('button', { name: /admin\.flush$/i }))
    await waitFor(() => expect(screen.getByText('admin.confirm_flush_pattern')).toBeInTheDocument())
    expect(adminSystemApi.flushCachePattern).not.toHaveBeenCalled()

    // Cancelling leaves the cache untouched.
    fireEvent.click(screen.getByRole('button', { name: 'common.cancel' }))
    await waitFor(() => expect(screen.queryByText('admin.confirm_flush_pattern')).not.toBeInTheDocument())
    expect(adminSystemApi.flushCachePattern).not.toHaveBeenCalled()
  })

  it('flushes the pattern only after the confirmation is accepted', async () => {
    vi.mocked(adminSystemApi.flushCachePattern).mockResolvedValue({ success: true, message: 'flushed' } as any)

    render(<SystemCacheTab t={t} language="en" />)
    await screen.findByText('1,500')

    fireEvent.change(screen.getByPlaceholderText('admin.pattern_placeholder'), { target: { value: 'books:*' } })
    fireEvent.click(screen.getByRole('button', { name: /admin\.flush$/i }))
    await screen.findByText('admin.confirm_flush_pattern')

    const confirmButton = screen.getAllByRole('button', { name: /admin\.flush$/i })[0]
    fireEvent.click(confirmButton)

    await waitFor(() => expect(adminSystemApi.flushCachePattern).toHaveBeenCalledWith('books:*'))
  })
})
