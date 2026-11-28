import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { SubmissionsScreen } from '@/components/publish/submissions-screen'
import { PublishContainer } from '@/components/publish/publish-container'
import type { SubmissionOut } from '@/lib/api/publish'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    language: 'en',
    direction: 'ltr',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const mockPush = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, back: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}))

const mockGetMySubmissions = vi.fn()
const mockGetUploadUrl = vi.fn()
const mockSubmitBook = vi.fn()

vi.mock('@/lib/api/publish', () => ({
  publishApi: {
    getMySubmissions: (...args: unknown[]) => mockGetMySubmissions(...args),
    getUploadUrl: (...args: unknown[]) => mockGetUploadUrl(...args),
    submitBook: (...args: unknown[]) => mockSubmitBook(...args),
  },
}))

const makeSubmission = (over: Partial<SubmissionOut> = {}): SubmissionOut => ({
  id: 's1',
  title: 'Kitab al-Adab',
  author: 'Al-Muhasibi',
  status: 'pending',
  ...over,
})

describe('SubmissionsScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetMySubmissions.mockResolvedValue({ data: { submissions: [] } })
  })

  it('renders submissions with their status once loaded', async () => {
    mockGetMySubmissions.mockResolvedValue({
      data: {
        submissions: [
          makeSubmission({ id: 'a', title: 'Pending Book', status: 'pending' }),
          makeSubmission({ id: 'b', title: 'Approved Book', status: 'approved' }),
        ],
      },
    })

    render(<SubmissionsScreen />)

    await waitFor(() => {
      expect(screen.getByText('Pending Book')).toBeTruthy()
    })
    expect(screen.getByText('Approved Book')).toBeTruthy()
    // Phase 5: statuses render through publish.status_* keys, not the raw
    // machine enum — the mock's t() echoes the key back.
    expect(screen.getAllByText('publish.status_approved').length).toBe(1)
    expect(screen.getAllByText('publish.status_pending').length).toBe(1)
    expect(screen.queryByText('approved')).toBeNull()
    expect(screen.queryByText('pending')).toBeNull()
    expect(mockGetMySubmissions).toHaveBeenCalledWith({ limit: 50 })
  })

  it('shows an error state with working retry when the fetch fails', async () => {
    mockGetMySubmissions.mockRejectedValueOnce(new Error('network down'))

    render(<SubmissionsScreen />)

    const alert = await waitFor(() => screen.getByRole('alert'))
    expect(alert.textContent).toContain('publish.submissions_error')

    mockGetMySubmissions.mockResolvedValue({
      data: { submissions: [makeSubmission({ title: 'Recovered' })] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }))

    await waitFor(() => {
      expect(screen.getByText('Recovered')).toBeTruthy()
    })
    expect(mockGetMySubmissions).toHaveBeenCalledTimes(2)
  })

  it('shows the empty state when there are no submissions', async () => {
    render(<SubmissionsScreen />)

    await waitFor(() => {
      expect(screen.getByText('publish.no_submissions')).toBeTruthy()
    })
  })
})

describe('PublishContainer (T3.2)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetMySubmissions.mockResolvedValue({ data: { submissions: [] } })
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 200 })),
    )
  })

  it('does not render a cover picker until the backend accepts covers', () => {
    render(<PublishContainer />)

    expect(document.querySelector('input[type="file"][accept^="image/"]')).toBeNull()
    // Manuscript picker stays.
    expect(document.querySelector('input[type="file"][accept*=".pdf"]')).not.toBeNull()
  })

  it('after a successful submit, View Submissions navigates to the real route and refreshes the list', async () => {
    mockGetUploadUrl.mockResolvedValue({
      data: {
        items: [{ filename: 'book.pdf', object_key: 'k', upload_url: 'https://r2.example.com/u?sig=1', error: null }],
      },
    })
    mockSubmitBook.mockResolvedValue({ data: makeSubmission() })

    render(<PublishContainer />)

    fireEvent.change(screen.getByLabelText('publish.book_title'), { target: { value: 'My Book' } })
    fireEvent.change(screen.getByLabelText('publish.author_name'), { target: { value: 'Me' } })
    const manuscriptInput = document.querySelector('input[type="file"][accept*=".pdf"]') as HTMLInputElement
    fireEvent.change(manuscriptInput, {
      target: { files: [new File(['pdf'], 'book.pdf', { type: 'application/pdf' })] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'publish.submit' }))

    const viewButton = await waitFor(() => screen.getByRole('button', { name: 'publish.view_submissions' }))
    fireEvent.click(viewButton)

    expect(mockPush).toHaveBeenCalledWith('/library/submissions')
    // Initial load on mount + refresh after successful submit.
    await waitFor(() => {
      expect(mockGetMySubmissions).toHaveBeenCalledTimes(2)
    })
  })

  it('does not submit a manuscript when the presigned upload fails (F5-03)', async () => {
    // The PUT goes straight to object storage and bypasses apiClient, so its
    // status has to be checked explicitly — a 403 used to be discarded and the
    // submit went ahead referencing a file that was never stored.
    mockGetUploadUrl.mockResolvedValue({
      data: {
        items: [{ filename: 'book.pdf', object_key: 'k', upload_url: 'https://r2.example.com/u?sig=1', error: null }],
      },
    })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 403 })))

    render(<PublishContainer />)

    fireEvent.change(screen.getByLabelText('publish.book_title'), { target: { value: 'My Book' } })
    fireEvent.change(screen.getByLabelText('publish.author_name'), { target: { value: 'Me' } })
    const manuscriptInput = document.querySelector('input[type="file"][accept*=".pdf"]') as HTMLInputElement
    fireEvent.change(manuscriptInput, {
      target: { files: [new File(['pdf'], 'book.pdf', { type: 'application/pdf' })] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'publish.submit' }))

    const alert = await waitFor(() => screen.getByRole('alert'))
    expect(alert.textContent).toContain('publish.upload_failed')
    expect(mockSubmitBook).not.toHaveBeenCalled()
  })
})
