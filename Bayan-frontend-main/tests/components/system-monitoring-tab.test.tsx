import { vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api/admin-system-extended', () => ({
  adminSystemExtApi: { getMonitoringRules: vi.fn(), getMonitoringAlerts: vi.fn(), createMonitoringRule: vi.fn(), deleteMonitoringRule: vi.fn() },
}))

import { screen } from '@testing-library/react'
import { SystemMonitoringTab } from '@/components/admin/system-monitoring-tab'
import { adminSystemExtApi } from '@/lib/api/admin-system-extended'
import { createTabTest } from './admin-tab-test-utils.tsx'

const t = (key: string) => key

const mockRules = [
  { id: '1', name: 'High Error Rate', metric: 'error_rate', threshold: 10, enabled: true, last_triggered: '2025-01-01T00:00:00Z' },
  { id: '2', name: 'Queue Depth', metric: 'queue_depth', threshold: 100, enabled: false, last_triggered: null },
]
const mockAlerts = [{ name: 'High Error Rate', message: 'Error rate exceeded 10%', timestamp: '2025-01-01T00:00:00Z' }]

createTabTest({
  name: 'SystemMonitoringTab',
  Component: SystemMonitoringTab,
  props: { t, language: 'en' },
  mockResolved: () => {
    vi.mocked(adminSystemExtApi.getMonitoringRules).mockResolvedValue(mockRules as any)
    vi.mocked(adminSystemExtApi.getMonitoringAlerts).mockResolvedValue(mockAlerts as any)
  },
  mockPending: () => {
    vi.mocked(adminSystemExtApi.getMonitoringRules).mockReturnValue(new Promise(() => {}))
    vi.mocked(adminSystemExtApi.getMonitoringAlerts).mockReturnValue(new Promise(() => {}))
  },
  mockRejected: () => {
    vi.mocked(adminSystemExtApi.getMonitoringRules).mockRejectedValue(new Error('fail'))
    vi.mocked(adminSystemExtApi.getMonitoringAlerts).mockRejectedValue(new Error('fail'))
  },
  assertLoaded: async () => {
    expect(await screen.findByText('Queue Depth')).toBeInTheDocument()
    expect(screen.getByText('error_rate')).toBeInTheDocument()
  },
  errorKey: 'admin.failed_to_load_monitoring',
})
