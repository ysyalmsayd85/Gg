import { vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api/admin-system', () => ({
  adminSystemApi: { getJobStats: vi.fn(), getIngestionStats: vi.fn(), purgeFailedJobs: vi.fn() },
}))

import { screen } from '@testing-library/react'
import { SystemServicesTab } from '@/components/admin/system-services-tab'
import { adminSystemApi } from '@/lib/api/admin-system'
import { createTabTest } from './admin-tab-test-utils.tsx'

const t = (key: string) => key

const mockJobStats = { total: 100, pending: 5, running: 3, completed: 90, failed: 2 }
const mockIngestionStats = { total_jobs: 50, pending: 2, processing: 1, completed: 45, failed: 1, needs_review: 1 }

createTabTest({
  name: 'SystemServicesTab',
  Component: SystemServicesTab,
  props: { t },
  mockResolved: () => {
    vi.mocked(adminSystemApi.getJobStats).mockResolvedValue(mockJobStats as any)
    vi.mocked(adminSystemApi.getIngestionStats).mockResolvedValue(mockIngestionStats as any)
  },
  mockPending: () => {
    vi.mocked(adminSystemApi.getJobStats).mockReturnValue(new Promise(() => {}))
    vi.mocked(adminSystemApi.getIngestionStats).mockReturnValue(new Promise(() => {}))
  },
  mockRejected: () => {
    vi.mocked(adminSystemApi.getJobStats).mockRejectedValue(new Error('fail'))
    vi.mocked(adminSystemApi.getIngestionStats).mockRejectedValue(new Error('fail'))
  },
  assertLoaded: async () => {
    expect(await screen.findByText('100')).toBeInTheDocument()
    expect(screen.getByText('50')).toBeInTheDocument()
  },
  errorKey: 'admin.failed_to_load_services',
})
