import { vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api/admin-system-extended', () => ({
  adminSystemExtApi: { getUserPresence: vi.fn() },
}))

import { screen } from '@testing-library/react'
import { SystemUsersTab } from '@/components/admin/system-users-tab'
import { adminSystemExtApi } from '@/lib/api/admin-system-extended'
import { createTabTest } from './admin-tab-test-utils.tsx'

const t = (key: string) => key

const mockPresence = {
  users: [
    { user_id: 'u1', name: 'Alice', email: 'alice@test.com', is_online: true, last_seen: '2025-01-01T00:00:00Z', session_count: 2, ip_address: '1.2.3.4' },
    { user_id: 'u2', name: 'Bob', email: 'bob@test.com', is_online: false, last_seen: '2024-12-31T00:00:00Z', session_count: 0, ip_address: null },
  ],
  total_users: 100,
  online_users: 15,
  offline_users: 85,
  active_sessions: 20,
}

createTabTest({
  name: 'SystemUsersTab',
  Component: SystemUsersTab,
  props: { t, language: 'en' },
  mockResolved: () => { vi.mocked(adminSystemExtApi.getUserPresence).mockResolvedValue(mockPresence as any) },
  mockPending: () => { vi.mocked(adminSystemExtApi.getUserPresence).mockReturnValue(new Promise(() => {})) },
  mockRejected: () => { vi.mocked(adminSystemExtApi.getUserPresence).mockRejectedValue(new Error('fail')) },
  assertLoaded: async () => {
    expect(await screen.findByText('100')).toBeInTheDocument()
    expect(screen.getByText('Alice')).toBeInTheDocument()
  },
  errorKey: 'admin.failed_to_load_users',
})
