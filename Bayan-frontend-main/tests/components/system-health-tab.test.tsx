import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api/admin-system', () => ({
  adminSystemApi: { getHealth: vi.fn(), getMetrics: vi.fn() },
}))

import { render, screen, waitFor } from '@testing-library/react'
import { SystemHealthTab } from '@/components/admin/system-health-tab'
import { adminSystemApi } from '@/lib/api/admin-system'
import { createTabTest } from './admin-tab-test-utils.tsx'

const t = (key: string) => key

const mockHealth = {
  status: 'healthy', uptime_seconds: 86400, timestamp: '2025-01-01T00:00:00Z',
  services: [
    { name: 'redis', status: 'healthy', latency_ms: 1 },
    { name: 'postgres', status: 'degraded', latency_ms: 50, message: 'Slow queries' },
  ],
}
const mockMetrics = {
  cpu_percent: 45.2, memory_percent: 68.5, memory_used_mb: 2048, memory_total_mb: 3000,
  disk_percent: 55.0, disk_used_gb: 110, disk_free_gb: 90,
}

createTabTest({
  name: 'SystemHealthTab',
  Component: SystemHealthTab,
  props: { t, language: 'en' },
  mockResolved: () => {
    vi.mocked(adminSystemApi.getHealth).mockResolvedValue(mockHealth as any)
    vi.mocked(adminSystemApi.getMetrics).mockResolvedValue(mockMetrics as any)
  },
  mockPending: () => {
    vi.mocked(adminSystemApi.getHealth).mockReturnValue(new Promise(() => {}))
    vi.mocked(adminSystemApi.getMetrics).mockReturnValue(new Promise(() => {}))
  },
  mockRejected: () => {
    vi.mocked(adminSystemApi.getHealth).mockRejectedValue(new Error('fail'))
    vi.mocked(adminSystemApi.getMetrics).mockRejectedValue(new Error('fail'))
  },
  assertLoaded: async () => {
    await waitFor(() => expect(screen.getAllByText('healthy').length).toBeGreaterThan(0))
    expect(screen.getByText('45.2%')).toBeInTheDocument()
  },
  errorKey: 'admin.failed_to_load_health',
})

describe('SystemHealthTab resilience', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('still renders health when the metrics request fails', async () => {
    vi.mocked(adminSystemApi.getHealth).mockResolvedValue(mockHealth as any)
    vi.mocked(adminSystemApi.getMetrics).mockRejectedValue(new Error('metrics unavailable'))

    render(<SystemHealthTab t={t} language="en" />)

    await waitFor(() => expect(screen.getAllByText('healthy').length).toBeGreaterThan(0))
    // Health data survives; the resource-metrics section is simply omitted.
    expect(screen.queryByText('45.2%')).not.toBeInTheDocument()
  })

  it('renders health when metrics returns null metric values', async () => {
    // The backend degrades individual collectors to null (psutil absent).
    vi.mocked(adminSystemApi.getHealth).mockResolvedValue(mockHealth as any)
    vi.mocked(adminSystemApi.getMetrics).mockResolvedValue({
      cpu_percent: null,
      memory_percent: null,
      memory_used_mb: null,
      memory_total_mb: null,
      memory_percent_unused: null,
      disk_percent: 55.0,
      disk_used_gb: 110,
      disk_free_gb: 90,
      db_pool_size: 5,
      db_pool_checked_in: 5,
      db_pool_checked_out: 1,
      redis_connected_clients: 2,
      process_threads: null,
      process_resident_mb: null,
    } as any)

    render(<SystemHealthTab t={t} language="en" />)

    await waitFor(() => expect(screen.getAllByText('healthy').length).toBeGreaterThan(0))
    // Null collectors are skipped instead of crashing on .toFixed().
    expect(screen.getByText('55.0%')).toBeInTheDocument()
  })

  it('shows the health error state when the health request itself fails', async () => {
    vi.mocked(adminSystemApi.getHealth).mockRejectedValue(new Error('down'))
    vi.mocked(adminSystemApi.getMetrics).mockResolvedValue(mockMetrics as any)

    render(<SystemHealthTab t={t} language="en" />)

    await waitFor(() => expect(screen.getByText('admin.failed_to_load_health')).toBeInTheDocument())
  })
})
