import { vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api/admin-system', () => ({
  adminSystemApi: { getConfig: vi.fn() },
}))

import { screen } from '@testing-library/react'
import { SystemConfigTab } from '@/components/admin/system-config-tab'
import { adminSystemApi } from '@/lib/api/admin-system'
import { createTabTest } from './admin-tab-test-utils.tsx'

const t = (key: string) => key

const mockConfig = {
  app_name: 'Bayan', version: '2.0.0', environment: 'production',
  storage_backend: 's3', database_type: 'postgresql', redis_configured: true,
  llm_primary_model: 'gpt-4', llm_fallback_model: 'gpt-3.5',
  cors_origins_count: 3, rate_limit_enabled: true, api_docs_exposed: false,
}

createTabTest({
  name: 'SystemConfigTab',
  Component: SystemConfigTab,
  props: { t },
  mockResolved: () => { vi.mocked(adminSystemApi.getConfig).mockResolvedValue(mockConfig as any) },
  mockPending: () => { vi.mocked(adminSystemApi.getConfig).mockReturnValue(new Promise(() => {})) },
  mockRejected: () => { vi.mocked(adminSystemApi.getConfig).mockRejectedValue(new Error('fail')) },
  assertLoaded: async () => {
    expect(await screen.findByText('Bayan')).toBeInTheDocument()
    expect(screen.getByText('2.0.0')).toBeInTheDocument()
  },
  errorKey: 'admin.failed_to_load_config',
})
