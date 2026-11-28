import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { ContentReportsTab } from '@/components/admin/content-reports-tab'

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

vi.mock('@/lib/api/admin', () => ({
  adminApi: {
    getContentReports: vi.fn(),
    resolveContentReport: vi.fn(),
  },
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (key: string) => key, language: 'en' }),
}))

const mockReports = {
  data: {
    reports: [
      { id: 'r1', book_id: 42, reporter_id: 'u1', reason: 'Inappropriate content', description: 'Bad book', status: 'open', resolved_by: null, resolution_note: '', created_at: '2025-01-01T00:00:00Z', resolved_at: null, target_type: 'book', target_id: '42' },
      { id: 'r2', book_id: null, reporter_id: 'u2', reason: 'Spam review', description: '', status: 'resolved', resolved_by: 'admin', resolution_note: 'Removed', created_at: '2025-01-01T00:00:00Z', resolved_at: '2025-01-02T00:00:00Z', target_type: 'review', target_id: '99' },
    ],
  },
}

import { adminApi } from '@/lib/api/admin'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('ContentReportsTab', () => {
  it('shows loading state initially', () => {
    vi.mocked(adminApi.getContentReports).mockReturnValue(new Promise(() => {}))
    render(<ContentReportsTab />)
    const skeletons = document.querySelectorAll('.animate-pulse')
    expect(skeletons.length).toBeGreaterThan(0)
  })

  it('renders reports after loading', async () => {
    vi.mocked(adminApi.getContentReports).mockResolvedValue(mockReports as any)
    render(<ContentReportsTab />)
    await waitFor(() => {
      expect(screen.getByText('Inappropriate content')).toBeInTheDocument()
    })
    expect(screen.getByText('Spam review')).toBeInTheDocument()
    expect(screen.getByText('open')).toBeInTheDocument()
    expect(screen.getByText('resolved')).toBeInTheDocument()
  })

  it('shows resolve button for open reports', async () => {
    vi.mocked(adminApi.getContentReports).mockResolvedValue(mockReports as any)
    render(<ContentReportsTab />)
    await waitFor(() => {
      expect(screen.getAllByText('admin.resolve').length).toBeGreaterThan(0)
    })
  })

  it('shows no reports message when empty', async () => {
    vi.mocked(adminApi.getContentReports).mockResolvedValue({ data: { reports: [] } } as any)
    render(<ContentReportsTab />)
    await waitFor(() => {
      expect(screen.getByText('admin.no_reports')).toBeInTheDocument()
    })
  })
})
