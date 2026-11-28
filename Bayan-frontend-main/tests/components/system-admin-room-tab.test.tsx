import { vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api/admin-system-extended', () => ({
  adminSystemExtApi: { getAdminPermissions: vi.fn(), getAdminAudit: vi.fn(), assignRole: vi.fn(), revokeRole: vi.fn() },
}))

import { screen } from '@testing-library/react'
import { SystemAdminRoomTab } from '@/components/admin/system-admin-room-tab'
import { adminSystemExtApi } from '@/lib/api/admin-system-extended'
import { createTabTest } from './admin-tab-test-utils.tsx'

const t = (key: string) => key

const mockAdmins = [
  { user_id: 'u1', name: 'Admin One', email: 'admin@test.com', roles: [{ name: 'admin', slug: 'admin' }], permissions: ['manage_books', 'manage_users'] },
]
const mockAudit = { changes: [{ actor: 'admin@test.com', action: 'assigned role', target: 'user@test.com', timestamp: '2025-01-01T00:00:00Z', details: { role: 'moderator' } }], total: 1 }

createTabTest({
  name: 'SystemAdminRoomTab',
  Component: SystemAdminRoomTab,
  props: { t, language: 'en' },
  mockResolved: () => {
    vi.mocked(adminSystemExtApi.getAdminPermissions).mockResolvedValue(mockAdmins as any)
    vi.mocked(adminSystemExtApi.getAdminAudit).mockResolvedValue(mockAudit as any)
  },
  mockPending: () => {
    vi.mocked(adminSystemExtApi.getAdminPermissions).mockReturnValue(new Promise(() => {}))
    vi.mocked(adminSystemExtApi.getAdminAudit).mockReturnValue(new Promise(() => {}))
  },
  mockRejected: () => {
    vi.mocked(adminSystemExtApi.getAdminPermissions).mockRejectedValue(new Error('fail'))
    vi.mocked(adminSystemExtApi.getAdminAudit).mockRejectedValue(new Error('fail'))
  },
  assertLoaded: async () => {
    expect(await screen.findByText('Admin One')).toBeInTheDocument()
    expect(screen.getByText('manage_books, manage_users')).toBeInTheDocument()
  },
  errorKey: 'admin.failed_to_load_admin_room',
})
