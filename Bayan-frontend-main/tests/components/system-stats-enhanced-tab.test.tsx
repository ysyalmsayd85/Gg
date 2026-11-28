import { vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api/admin-system-extended', () => ({
  adminSystemExtApi: { getStatsOverview: vi.fn() },
}))

import { screen } from '@testing-library/react'
import { SystemStatsEnhancedTab } from '@/components/admin/system-stats-enhanced-tab'
import { adminSystemExtApi } from '@/lib/api/admin-system-extended'
import { createTabTest } from './admin-tab-test-utils.tsx'

const t = (key: string) => key

const mockStats = {
  total_books: 5000, total_users: 1200, total_reviews: 3400, total_requests: 25000,
  new_users_today: 12, books_added_today: 5, active_sessions: 45, queue_depth: 3,
  storage_used_gb: 120.5, storage_free_gb: 380.0,
}

createTabTest({
  name: 'SystemStatsEnhancedTab',
  Component: SystemStatsEnhancedTab,
  props: { t, language: 'en' },
  mockResolved: () => { vi.mocked(adminSystemExtApi.getStatsOverview).mockResolvedValue(mockStats as any) },
  mockPending: () => { vi.mocked(adminSystemExtApi.getStatsOverview).mockReturnValue(new Promise(() => {})) },
  mockRejected: () => { vi.mocked(adminSystemExtApi.getStatsOverview).mockRejectedValue(new Error('fail')) },
  assertLoaded: async () => {
    expect(await screen.findByText('5,000')).toBeInTheDocument()
    expect(screen.getByText('1,200')).toBeInTheDocument()
  },
  errorKey: 'admin.failed_to_load_stats',
})
