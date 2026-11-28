import { vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api/admin-system', () => ({
  adminSystemApi: { getStorage: vi.fn(), getAuditStats: vi.fn(), vacuumDb: vi.fn(), cleanupSessions: vi.fn(), rebuildSearchIndex: vi.fn() },
}))

import { screen } from '@testing-library/react'
import { SystemMaintenanceTab } from '@/components/admin/system-maintenance-tab'
import { adminSystemApi } from '@/lib/api/admin-system'
import { createTabTest } from './admin-tab-test-utils.tsx'

const t = (key: string) => key

const mockStorage = { total_size_bytes: 1073741824, book_files_bytes: 536870912 }
const mockAuditStats = { total_events: 12345, events_today: 42, top_actions: [{ action: 'login', count: 100 }, { action: 'upload', count: 50 }] }

createTabTest({
  name: 'SystemMaintenanceTab',
  Component: SystemMaintenanceTab,
  props: { t, language: 'en' },
  mockResolved: () => {
    vi.mocked(adminSystemApi.getStorage).mockResolvedValue(mockStorage as any)
    vi.mocked(adminSystemApi.getAuditStats).mockResolvedValue(mockAuditStats as any)
  },
  mockPending: () => {
    vi.mocked(adminSystemApi.getStorage).mockReturnValue(new Promise(() => {}))
    vi.mocked(adminSystemApi.getAuditStats).mockReturnValue(new Promise(() => {}))
  },
  mockRejected: () => {
    vi.mocked(adminSystemApi.getStorage).mockRejectedValue(new Error('fail'))
    vi.mocked(adminSystemApi.getAuditStats).mockRejectedValue(new Error('fail'))
  },
  assertLoaded: async () => {
    expect(await screen.findByText('12,345')).toBeInTheDocument()
    expect(screen.getByText('42')).toBeInTheDocument()
  },
  errorKey: 'admin.failed_to_load_maintenance',
})
