import { vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api/admin-system-extended', () => ({
  adminSystemExtApi: { getQueueStatus: vi.fn() },
}))

import { screen } from '@testing-library/react'
import { SystemQueueTab } from '@/components/admin/system-queue-tab'
import { adminSystemExtApi } from '@/lib/api/admin-system-extended'
import { createTabTest } from './admin-tab-test-utils.tsx'

const t = (key: string) => key

const mockQueue = {
  total_items: 250, queued: 10, processing: 5, fulfilled: 230, failed: 5,
  recent_items: [{ title: 'Book A', author: 'Author 1', source: 'openlibrary', status: 'queued', added_date: '2025-01-01T00:00:00Z' }],
}

createTabTest({
  name: 'SystemQueueTab',
  Component: SystemQueueTab,
  props: { t, language: 'en' },
  mockResolved: () => { vi.mocked(adminSystemExtApi.getQueueStatus).mockResolvedValue(mockQueue as any) },
  mockPending: () => { vi.mocked(adminSystemExtApi.getQueueStatus).mockReturnValue(new Promise(() => {})) },
  mockRejected: () => { vi.mocked(adminSystemExtApi.getQueueStatus).mockRejectedValue(new Error('fail')) },
  assertLoaded: async () => {
    expect(await screen.findByText('250')).toBeInTheDocument()
    expect(screen.getByText('Book A')).toBeInTheDocument()
  },
  errorKey: 'admin.failed_to_load_queue',
})
