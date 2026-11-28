import { vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api/admin-system-extended', () => ({
  adminSystemExtApi: { getReportConfig: vi.fn(), generateReport: vi.fn() },
}))

import { screen } from '@testing-library/react'
import { SystemReportsTab } from '@/components/admin/system-reports-tab'
import { adminSystemExtApi } from '@/lib/api/admin-system-extended'
import { createTabTest } from './admin-tab-test-utils.tsx'

const t = (key: string) => key

const mockReportConfig = {
  report_types: [
    { id: 'usage', name: 'Usage Report', description: 'User activity report' },
    { id: 'inventory', name: 'Inventory Report', description: 'Book inventory report' },
  ],
  generated_reports: [
    { id: 'r1', type: 'usage', generated_at: '2025-01-01T00:00:00Z', status: 'completed', summary: { total: 100 } },
  ],
}

createTabTest({
  name: 'SystemReportsTab',
  Component: SystemReportsTab,
  props: { t, language: 'en' },
  mockResolved: () => { vi.mocked(adminSystemExtApi.getReportConfig).mockResolvedValue(mockReportConfig as any) },
  mockPending: () => { vi.mocked(adminSystemExtApi.getReportConfig).mockReturnValue(new Promise(() => {})) },
  mockRejected: () => { vi.mocked(adminSystemExtApi.getReportConfig).mockRejectedValue(new Error('fail')) },
  assertLoaded: async () => {
    expect(await screen.findByText('Usage Report')).toBeInTheDocument()
    expect(screen.getByText('Inventory Report')).toBeInTheDocument()
  },
  errorKey: 'admin.failed_to_load_reports',
})
