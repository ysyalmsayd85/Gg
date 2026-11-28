import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { IngestJobsTab } from '@/components/admin/ingest-jobs-tab'

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

vi.mock('@/lib/api/admin', () => ({
  adminApi: {
    getIngestJobs: vi.fn(),
    retryIngestJob: vi.fn(),
    deleteIngestJob: vi.fn(),
    updateIngestJob: vi.fn(),
  },
}))

/** Echo the key and its params so named-label assertions are exact. */
const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key}:${JSON.stringify(params)}` : key

const mockJobs = {
  data: {
    items: [
      { id: 'j1', object_key: 'books/a.pdf', original_filename: 'book.pdf', size_bytes: 1048576, status: 'pending', kind: 'pdf', parent_job_id: null, classification_hint: null, extracted_title: 'Test Book', extracted_author: 'Test Author', category_id: 1, classification_confidence: 0.9, book_id: null, error_detail: null, child_counts: null, created_at: '2025-01-01T00:00:00Z', updated_at: '2025-01-01T00:00:00Z' },
      { id: 'j2', object_key: 'books/b.epub', original_filename: 'bad.epub', size_bytes: 2097152, status: 'failed', kind: 'epub', parent_job_id: null, classification_hint: null, extracted_title: null, extracted_author: null, category_id: null, classification_confidence: null, book_id: null, error_detail: 'Parse error', child_counts: null, created_at: '2025-01-01T00:00:00Z', updated_at: '2025-01-01T00:00:00Z' },
    ],
    total: 2,
  },
}

import { adminApi } from '@/lib/api/admin'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('IngestJobsTab', () => {
  it('shows loading state initially', () => {
    vi.mocked(adminApi.getIngestJobs).mockReturnValue(new Promise(() => {}))
    render(<IngestJobsTab t={t} />)
    const skeletons = document.querySelectorAll('.animate-pulse')
    expect(skeletons.length).toBeGreaterThan(0)
  })

  it('renders jobs table after loading', async () => {
    vi.mocked(adminApi.getIngestJobs).mockResolvedValue(mockJobs as any)
    render(<IngestJobsTab t={t} />)
    await waitFor(() => {
      expect(screen.getByText('book.pdf')).toBeInTheDocument()
    })
    expect(screen.getByText('bad.epub')).toBeInTheDocument()
    expect(screen.getByText('Test Book')).toBeInTheDocument()
    expect(screen.getByText('2 jobs')).toBeInTheDocument()
  })

  it('shows status filter dropdown', async () => {
    vi.mocked(adminApi.getIngestJobs).mockResolvedValue(mockJobs as any)
    render(<IngestJobsTab t={t} />)
    await waitFor(() => {
      expect(screen.getByText('admin.all_statuses')).toBeInTheDocument()
    })
    const select = screen.getByRole('combobox')
    expect(select).toBeInTheDocument()
  })

  it('shows no data message when empty', async () => {
    vi.mocked(adminApi.getIngestJobs).mockResolvedValue({ data: { items: [], total: 0 } } as any)
    render(<IngestJobsTab t={t} />)
    await waitFor(() => {
      expect(screen.getByText('common.no_data')).toBeInTheDocument()
    })
  })

  // A failed list request used to leave the table on the empty state, so a
  // 429 read as "there are no ingestion jobs" instead of "we could not ask".
  describe('silent list failure', () => {
    it('announces the failure instead of claiming there is no data', async () => {
      vi.mocked(adminApi.getIngestJobs).mockRejectedValue(new Error('429'))
      render(<IngestJobsTab t={t} />)

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('admin.failed_to_load_jobs')
      // The empty state must not be shown alongside the error: the two mean
      // opposite things.
      expect(screen.queryByText('common.no_data')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'common.retry' })).toBeInTheDocument()
    })

    it('retries on demand and clears the error once the list loads', async () => {
      vi.mocked(adminApi.getIngestJobs)
        .mockRejectedValueOnce(new Error('429'))
        .mockResolvedValue(mockJobs as any)
      render(<IngestJobsTab t={t} />)

      await screen.findByRole('alert')
      fireEvent.click(screen.getByRole('button', { name: 'common.retry' }))

      await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
      expect(screen.getByText('book.pdf')).toBeInTheDocument()
    })

    it('does not show the empty state when the first load fails', async () => {
      vi.mocked(adminApi.getIngestJobs).mockRejectedValue(new Error('offline'))
      render(<IngestJobsTab t={t} />)
      await screen.findByRole('alert')
      expect(screen.queryByText('common.no_data')).not.toBeInTheDocument()
    })
  })
  // D2: the row's delete control used to call the endpoint on the first click.
  // A destructive, irreversible action must be confirmed, and the confirmation
  // must name the file so the admin can tell which one they are about to lose.
  describe('destructive delete', () => {
    async function openDeleteFor(filename: string) {
      // The row's control is labelled with the job's own filename, so two rows
      // for similarly-named files stay distinguishable to a screen reader.
      fireEvent.click(
        screen.getByRole('button', {
          name: `admin.delete_job_named:${JSON.stringify({ name: filename })}`,
        }),
      )
      return screen.findByRole('dialog')
    }

    it('asks for confirmation and names the file before deleting', async () => {
      vi.mocked(adminApi.getIngestJobs).mockResolvedValue(mockJobs as any)
      render(<IngestJobsTab t={t} />)
      await screen.findByText('book.pdf')

      const dialog = await openDeleteFor('book.pdf')
      expect(within(dialog).getByText('admin.confirm_delete_job_title')).toBeInTheDocument()
      expect(dialog.textContent).toContain(
        'admin.confirm_delete_job_desc:{"name":"book.pdf"}',
      )
      // Nothing has been sent yet.
      expect(adminApi.deleteIngestJob).not.toHaveBeenCalled()

      fireEvent.click(within(dialog).getByRole('button', { name: 'admin.delete_job_confirm' }))
      await waitFor(() => {
        expect(adminApi.deleteIngestJob).toHaveBeenCalledWith('j1')
      })
    })

    it('cancels without calling the endpoint', async () => {
      vi.mocked(adminApi.getIngestJobs).mockResolvedValue(mockJobs as any)
      render(<IngestJobsTab t={t} />)
      await screen.findByText('book.pdf')

      const dialog = await openDeleteFor('book.pdf')
      fireEvent.click(within(dialog).getByRole('button', { name: 'common.cancel' }))

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      })
      expect(adminApi.deleteIngestJob).not.toHaveBeenCalled()
    })

    it('reports a failed delete and keeps the job', async () => {
      vi.mocked(adminApi.getIngestJobs).mockResolvedValue(mockJobs as any)
      vi.mocked(adminApi.deleteIngestJob).mockRejectedValue(new Error('500'))
      const { toast } = await import('sonner')
      render(<IngestJobsTab t={t} />)
      await screen.findByText('book.pdf')

      const dialog = await openDeleteFor('book.pdf')
      fireEvent.click(within(dialog).getByRole('button', { name: 'admin.delete_job_confirm' }))

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('admin.failed_to_delete_job')
      })
      expect(toast.success).not.toHaveBeenCalled()
      // The row is still listed so the admin knows nothing was lost silently.
      expect(screen.getByText('book.pdf')).toBeInTheDocument()
    })

    it('refreshes from the server so a confirmed delete is the one shown', async () => {
      // The list is re-read from the API after a delete rather than patched
      // locally, so the server remains the single source of truth.
      let remaining = mockJobs.data.items
      vi.mocked(adminApi.getIngestJobs).mockImplementation(async () => ({
        data: { items: remaining, total: remaining.length },
      }) as any)
      vi.mocked(adminApi.deleteIngestJob).mockImplementation(async (id: string) => {
        remaining = remaining.filter((j) => j.id !== id)
        return {} as any
      })
      render(<IngestJobsTab t={t} />)
      await screen.findByText('book.pdf')

      const dialog = await openDeleteFor('book.pdf')
      fireEvent.click(within(dialog).getByRole('button', { name: 'admin.delete_job_confirm' }))

      await waitFor(() => {
        expect(screen.queryByText('book.pdf')).not.toBeInTheDocument()
      })
      // Only the deleted row is gone.
      expect(screen.getByText('bad.epub')).toBeInTheDocument()
    })
  })
})
