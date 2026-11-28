import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { SubmissionsTab } from '@/components/admin/submissions-tab'

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

vi.mock('@/lib/api/admin', () => ({
  adminApi: {
    getSubmissions: vi.fn(),
    reviewSubmission: vi.fn(),
  },
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (key: string) => key, language: 'en' }),
}))

const mockSubmissions = {
  data: {
    submissions: [
      { id: 's1', title: 'Great Book', author: 'Author A', description: 'A wonderful book', tags: 'fiction', category_id: 1, file_url: '/files/great.pdf', file_size_mb: 5.2, license_type: 'CC-BY', license_url: null, status: 'pending', review_note: '', book_id: null, created_at: '2025-01-01T00:00:00Z', reviewed_at: null },
      { id: 's2', title: 'Approved Book', author: 'Author B', description: '', tags: '', category_id: 2, file_url: '/files/approved.pdf', file_size_mb: 3.1, license_type: 'MIT', license_url: null, status: 'approved', review_note: 'Good quality', book_id: 42, created_at: '2025-01-01T00:00:00Z', reviewed_at: '2025-01-02T00:00:00Z' },
    ],
  },
}

import { adminApi } from '@/lib/api/admin'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('SubmissionsTab', () => {
  it('shows loading state initially', () => {
    vi.mocked(adminApi.getSubmissions).mockReturnValue(new Promise(() => {}))
    render(<SubmissionsTab />)
    const skeletons = document.querySelectorAll('.animate-pulse')
    expect(skeletons.length).toBeGreaterThan(0)
  })

  it('renders submissions after loading', async () => {
    vi.mocked(adminApi.getSubmissions).mockResolvedValue(mockSubmissions as any)
    render(<SubmissionsTab />)
    await waitFor(() => {
      expect(screen.getByText('Great Book')).toBeInTheDocument()
    })
    expect(screen.getByText('Approved Book')).toBeInTheDocument()
    expect(screen.getByText('pending')).toBeInTheDocument()
    expect(screen.getByText('approved')).toBeInTheDocument()
  })

  it('shows review button for pending submissions', async () => {
    vi.mocked(adminApi.getSubmissions).mockResolvedValue(mockSubmissions as any)
    render(<SubmissionsTab />)
    await waitFor(() => {
      expect(screen.getAllByText('admin.review').length).toBeGreaterThan(0)
    })
  })

  it('shows no submissions message when empty', async () => {
    vi.mocked(adminApi.getSubmissions).mockResolvedValue({ data: { submissions: [] } } as any)
    render(<SubmissionsTab />)
    await waitFor(() => {
      expect(screen.getByText('admin.no_submissions')).toBeInTheDocument()
    })
  })
})
