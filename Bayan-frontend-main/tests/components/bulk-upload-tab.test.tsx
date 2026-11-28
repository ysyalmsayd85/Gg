import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { BulkUploadTab } from '@/components/admin/bulk-upload-tab'
import type { PresignedFetcher } from '@/lib/api/presigned-upload'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const mockGetUploadUrls = vi.fn()
const mockCreateIngestJobs = vi.fn()

vi.mock('@/lib/api/admin', () => ({
  adminApi: {
    getUploadUrls: (...args: any[]) => mockGetUploadUrls(...args),
    createIngestJobs: (...args: any[]) => mockCreateIngestJobs(...args),
  },
}))

function createMockFile(name: string, size = 1024, type = 'application/pdf'): File {
  const blob = new Blob(['x'.repeat(size)], { type })
  return new File([blob], name, { type })
}

function getFileInput(container: HTMLElement): HTMLInputElement {
  return container.querySelector('input[type="file"]')!
}

/** D8: every presigned PUT is driven through this injected fetcher. */
function okResponse(): Response {
  return { ok: true, status: 200, text: async () => '' } as unknown as Response
}

function statusResponse(status: number, body = ''): Response {
  return {
    ok: false,
    status,
    text: async () => body,
  } as unknown as Response
}

/** No real backoff waits in tests. */
const noSleep = async () => {}

async function addFile(container: HTMLElement, name: string) {
  const input = getFileInput(container)
  Object.defineProperty(input, 'files', { value: [createMockFile(name)] })
  fireEvent.change(input)
  await waitFor(() => {
    expect(screen.getByText('admin.upload_and_ingest')).toBeTruthy()
  })
}

describe('BulkUploadTab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders with no files initially', () => {
    const { container } = render(<BulkUploadTab />)
    expect(screen.getByText('admin.no_files_selected')).toBeTruthy()
    expect(screen.getByText('admin.select_files')).toBeTruthy()
    expect(getFileInput(container)).toBeTruthy()
  })

  it('shows upload button when files are added', async () => {
    const { container } = render(<BulkUploadTab />)
    await addFile(container, 'test.pdf')
    expect(screen.getByText('admin.upload_and_ingest')).toBeTruthy()
  })

  it('handles upload flow with successful upload', async () => {
    mockGetUploadUrls.mockResolvedValue({
      data: {
        items: [{ object_key: 'key1', upload_url: 'https://upload.example.com/file1', error: null }],
      },
    })
    mockCreateIngestJobs.mockResolvedValue({
      data: { jobs: [{ object_key: 'key1', error_detail: null }] },
    })
    const fetcher = vi.fn().mockResolvedValue(okResponse())

    const { container } = render(<BulkUploadTab uploadTransport={{ fetcher, sleep: noSleep }} />)
    await addFile(container, 'test.pdf')
    fireEvent.click(screen.getByText('admin.upload_and_ingest'))

    await waitFor(() => {
      expect(mockCreateIngestJobs).toHaveBeenCalledWith([{ object_key: 'key1', filename: 'test.pdf' }])
    })
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(fetcher.mock.calls[0][0]).toBe('https://upload.example.com/file1')
    // D8: a presigned URL is storage-signed — the Bayan token must not leak.
    const init = fetcher.mock.calls[0][1] as RequestInit
    expect(init.method).toBe('PUT')
    expect(new Headers(init.headers).has('Authorization')).toBe(false)
  })

  it('shows error state for file with upload URL failure', async () => {
    mockGetUploadUrls.mockResolvedValue({
      data: {
        items: [{ object_key: null, upload_url: null, error: 'Upload URL error' }],
      },
    })

    const { container } = render(<BulkUploadTab />)
    await addFile(container, 'bad.pdf')
    fireEvent.click(screen.getByText('admin.upload_and_ingest'))

    await waitFor(() => {
      expect(screen.getByText('Upload URL error')).toBeTruthy()
    })
  })

  it('surfaces a localized message when the upload URL is missing without an error string', async () => {
    mockGetUploadUrls.mockResolvedValue({
      data: { items: [{ object_key: null, upload_url: null, error: null }] },
    })

    const { container } = render(<BulkUploadTab />)
    await addFile(container, 'bad.pdf')
    fireEvent.click(screen.getByText('admin.upload_and_ingest'))

    await waitFor(() => {
      expect(screen.getByText('admin.no_upload_url')).toBeTruthy()
    })
  })

  it('allows removing a pending file', async () => {
    const { container } = render(<BulkUploadTab />)
    await addFile(container, 'test.pdf')

    fireEvent.click(screen.getByText('common.cancel'))
    expect(screen.queryByText('test.pdf')).toBeNull()
    expect(screen.getByText('admin.no_files_selected')).toBeTruthy()
  })

  it('handles upload with fetch failure', async () => {
    mockGetUploadUrls.mockResolvedValue({
      data: {
        items: [{ object_key: 'key1', upload_url: 'https://upload.example.com/file1' }],
      },
    })
    const fetcher = vi.fn().mockRejectedValue(new Error('Upload failed'))

    const { container } = render(<BulkUploadTab uploadTransport={{ fetcher, sleep: noSleep }} />)
    await addFile(container, 'test.pdf')
    fireEvent.click(screen.getByText('admin.upload_and_ingest'))

    await waitFor(() => {
      expect(screen.getByText('Upload failed')).toBeTruthy()
    })
    // No ingest job is created for a file that never reached storage.
    expect(mockCreateIngestJobs).not.toHaveBeenCalled()
  })

  // D8 regression: the old raw `fetch` never checked response.ok, so a 403 from
  // storage was recorded as a successful upload and handed to the ingest API.
  it('does not report success when storage rejects the PUT', async () => {
    mockGetUploadUrls.mockResolvedValue({
      data: {
        items: [{ object_key: 'key1', upload_url: 'https://upload.example.com/file1', error: null }],
      },
    })
    const fetcher = vi.fn().mockResolvedValue(statusResponse(500))

    const { container } = render(
      <BulkUploadTab uploadTransport={{ fetcher, sleep: noSleep, maxAttempts: 2 }} />,
    )
    await addFile(container, 'test.pdf')
    fireEvent.click(screen.getByText('admin.upload_and_ingest'))

    await waitFor(() => {
      expect(screen.getByText('admin.upload_failed_status')).toBeTruthy()
    })
    expect(mockCreateIngestJobs).not.toHaveBeenCalled()
  })

  it('retries a transient 5xx and then succeeds', async () => {
    mockGetUploadUrls.mockResolvedValue({
      data: {
        items: [{ object_key: 'key1', upload_url: 'https://upload.example.com/file1', error: null }],
      },
    })
    mockCreateIngestJobs.mockResolvedValue({
      data: { jobs: [{ object_key: 'key1', error_detail: null }] },
    })
    const fetcher = vi
      .fn<PresignedFetcher>()
      .mockResolvedValueOnce(statusResponse(503))
      .mockResolvedValueOnce(okResponse())

    const { container } = render(<BulkUploadTab uploadTransport={{ fetcher, sleep: noSleep }} />)
    await addFile(container, 'test.pdf')
    fireEvent.click(screen.getByText('admin.upload_and_ingest'))

    await waitFor(() => {
      expect(mockCreateIngestJobs).toHaveBeenCalled()
    })
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('mints a fresh presigned URL when the old signature has expired', async () => {
    mockGetUploadUrls
      .mockResolvedValueOnce({
        data: {
          items: [{ object_key: 'key1', upload_url: 'https://upload.example.com/stale', error: null }],
        },
      })
      .mockResolvedValueOnce({
        data: {
          items: [{ object_key: 'key1', upload_url: 'https://upload.example.com/fresh', error: null }],
        },
      })
    mockCreateIngestJobs.mockResolvedValue({
      data: { jobs: [{ object_key: 'key1', error_detail: null }] },
    })
    const fetcher = vi
      .fn<PresignedFetcher>()
      .mockResolvedValueOnce(statusResponse(403, '<Error><Code>AccessDenied</Code><Message>Request has expired</Message></Error>'))
      .mockResolvedValueOnce(okResponse())

    const { container } = render(<BulkUploadTab uploadTransport={{ fetcher, sleep: noSleep }} />)
    await addFile(container, 'test.pdf')
    fireEvent.click(screen.getByText('admin.upload_and_ingest'))

    await waitFor(() => {
      expect(mockCreateIngestJobs).toHaveBeenCalled()
    })
    // Second PUT went to the re-minted URL, not the dead one.
    expect(fetcher.mock.calls[1][0]).toBe('https://upload.example.com/fresh')
    // The refresh asked for exactly the one file that expired.
    expect(mockGetUploadUrls).toHaveBeenCalledTimes(2)
    expect(mockGetUploadUrls.mock.calls[1][0][0].filename).toBe('test.pdf')
  })

  it('reports the failure when a fresh URL cannot be minted after expiry', async () => {
    mockGetUploadUrls
      .mockResolvedValueOnce({
        data: {
          items: [{ object_key: 'key1', upload_url: 'https://upload.example.com/stale', error: null }],
        },
      })
      .mockResolvedValueOnce({
        data: { items: [{ object_key: null, upload_url: null, error: null }] },
      })
    const fetcher = vi
      .fn<PresignedFetcher>()
      .mockResolvedValue(statusResponse(403, 'Request has expired'))

    const { container } = render(<BulkUploadTab uploadTransport={{ fetcher, sleep: noSleep }} />)
    await addFile(container, 'test.pdf')
    fireEvent.click(screen.getByText('admin.upload_and_ingest'))

    await waitFor(() => {
      expect(screen.getByText('admin.no_upload_url')).toBeTruthy()
    })
    expect(mockCreateIngestJobs).not.toHaveBeenCalled()
  })

  it('handles ingest job errors', async () => {
    mockGetUploadUrls.mockResolvedValue({
      data: {
        items: [{ object_key: 'key1', upload_url: 'https://upload.example.com/file1', error: null }],
      },
    })
    mockCreateIngestJobs.mockResolvedValue({
      data: { jobs: [{ object_key: 'key1', error_detail: 'Invalid file format' }] },
    })
    const fetcher = vi.fn().mockResolvedValue(okResponse())

    const { container } = render(<BulkUploadTab uploadTransport={{ fetcher, sleep: noSleep }} />)
    await addFile(container, 'test.pdf')
    fireEvent.click(screen.getByText('admin.upload_and_ingest'))

    await waitFor(() => {
      expect(screen.getByText('Invalid file format')).toBeTruthy()
    })
  })

  it('derives the object key from the presigned URL when the API omits it', async () => {
    mockGetUploadUrls.mockResolvedValue({
      data: {
        items: [
          {
            object_key: null,
            upload_url: 'https://storage.example.com/books/derived%20key.pdf?X-Amz-Signature=abc',
            error: null,
          },
        ],
      },
    })
    mockCreateIngestJobs.mockResolvedValue({
      data: { jobs: [{ object_key: 'books/derived key.pdf', error_detail: null }] },
    })
    const fetcher = vi.fn().mockResolvedValue(okResponse())

    const { container } = render(<BulkUploadTab uploadTransport={{ fetcher, sleep: noSleep }} />)
    await addFile(container, 'test.pdf')
    fireEvent.click(screen.getByText('admin.upload_and_ingest'))

    await waitFor(() => {
      expect(mockCreateIngestJobs).toHaveBeenCalledWith([
        { object_key: 'books/derived key.pdf', filename: 'test.pdf' },
      ])
    })
  })
})