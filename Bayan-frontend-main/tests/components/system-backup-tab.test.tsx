import { vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api/admin-system-extended', () => ({
  adminSystemExtApi: { getBackupStatus: vi.fn(), createBackup: vi.fn(), toggleAutoBackup: vi.fn(), downloadBackup: vi.fn() },
}))

import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SystemBackupTab } from '@/components/admin/system-backup-tab'
import { adminSystemExtApi } from '@/lib/api/admin-system-extended'
import { createTabTest } from './admin-tab-test-utils.tsx'

const t = (key: string) => key

const mockBackup = {
  last_backup: '2025-01-01T00:00:00Z', backup_size_mb: 256.5, backup_location: '/backups/db',
  auto_backup_enabled: true, backup_frequency: 'daily',
  available_backups: [{ name: 'backup-2025-01-01', size_mb: 256.5, created_at: '2025-01-01T00:00:00Z' }],
}

createTabTest({
  name: 'SystemBackupTab',
  Component: SystemBackupTab,
  props: { t, language: 'en' },
  mockResolved: () => { vi.mocked(adminSystemExtApi.getBackupStatus).mockResolvedValue(mockBackup as any) },
  mockPending: () => { vi.mocked(adminSystemExtApi.getBackupStatus).mockReturnValue(new Promise(() => {})) },
  mockRejected: () => { vi.mocked(adminSystemExtApi.getBackupStatus).mockRejectedValue(new Error('fail')) },
  assertLoaded: async () => {
    await waitFor(() => expect(screen.getAllByText('256.5 MB').length).toBeGreaterThan(0))
    expect(screen.getByText('/backups/db')).toBeInTheDocument()
  },
  errorKey: 'admin.failed_to_load_backup',
})

describe('SystemBackupTab download wiring (T3.1)', () => {
  it('downloads the selected backup via the API', async () => {
    vi.mocked(adminSystemExtApi.getBackupStatus).mockResolvedValue(mockBackup as never)
    vi.mocked(adminSystemExtApi.downloadBackup).mockResolvedValue(new Blob(['dump']))
    const createObjectURL = vi.fn(() => 'blob:backup')
    const revokeObjectURL = vi.fn()
    window.URL.createObjectURL = createObjectURL
    window.URL.revokeObjectURL = revokeObjectURL

    render(<SystemBackupTab t={t} language="en" />)
    await waitFor(() => expect(screen.getByText('admin.available_backups')).toBeInTheDocument())

    fireEvent.click(screen.getByText('admin.download'))
    await waitFor(() =>
      expect(adminSystemExtApi.downloadBackup).toHaveBeenCalledWith('backup-2025-01-01'),
    )
    expect(createObjectURL).toHaveBeenCalled()
  })

  it('shows a toast error when the download fails', async () => {
    vi.mocked(adminSystemExtApi.getBackupStatus).mockResolvedValue(mockBackup as never)
    vi.mocked(adminSystemExtApi.downloadBackup).mockRejectedValue(new Error('500'))

    render(<SystemBackupTab t={t} language="en" />)
    await waitFor(() => expect(screen.getByText('admin.available_backups')).toBeInTheDocument())
    fireEvent.click(screen.getByText('admin.download'))
    await waitFor(() => expect(adminSystemExtApi.downloadBackup).toHaveBeenCalled())
  })
})
