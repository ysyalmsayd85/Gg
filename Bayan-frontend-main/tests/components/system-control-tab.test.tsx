import { vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api/admin-system-extended', () => ({
  adminSystemExtApi: { getServices: vi.fn(), toggleService: vi.fn() },
}))

import { screen } from '@testing-library/react'
import { SystemControlTab } from '@/components/admin/system-control-tab'
import { adminSystemExtApi } from '@/lib/api/admin-system-extended'
import { createTabTest } from './admin-tab-test-utils.tsx'

const t = (key: string) => key

const mockServices = [
  { name: 'harvester', enabled: true },
  { name: 'discovery', enabled: false },
]

createTabTest({
  name: 'SystemControlTab',
  Component: SystemControlTab,
  props: { t },
  mockResolved: () => { vi.mocked(adminSystemExtApi.getServices).mockResolvedValue({ services: mockServices } as any) },
  mockPending: () => { vi.mocked(adminSystemExtApi.getServices).mockReturnValue(new Promise(() => {})) },
  mockRejected: () => { vi.mocked(adminSystemExtApi.getServices).mockRejectedValue(new Error('fail')) },
  assertLoaded: async () => {
    expect(await screen.findByText('harvester')).toBeInTheDocument()
    expect(screen.getByText('discovery')).toBeInTheDocument()
  },
  errorKey: 'admin.failed_to_load_services',
})
