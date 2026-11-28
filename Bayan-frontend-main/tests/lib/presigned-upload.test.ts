import { describe, it, expect, vi } from 'vitest'
import {
  uploadToPresignedUrl,
  PresignedUploadError,
  type PresignedFetcher,
} from '@/lib/api/presigned-upload'

const noSleep = async () => {}

function res(status: number, body = ''): Response {
  return { ok: status >= 200 && status < 300, status, text: async () => body } as unknown as Response
}

function file(): Blob {
  return new Blob(['bytes'], { type: 'application/pdf' })
}

function fetcherReturning(...responses: Response[]): ReturnType<typeof vi.fn> {
  const impl = vi.fn<PresignedFetcher>()
  for (const r of responses) impl.mockResolvedValueOnce(r)
  impl.mockResolvedValue(res(200))
  return impl
}

/** A fetcher that answers every attempt with the same status. */
function always(status: number, body = ''): ReturnType<typeof vi.fn> {
  return vi.fn<PresignedFetcher>().mockResolvedValue(res(status, body))
}

describe('uploadToPresignedUrl', () => {
  it('sends a PUT with the content type and no auth header', async () => {
    const fetcher = fetcherReturning(res(200))
    await uploadToPresignedUrl('https://storage.example.com/k', file(), { fetcher, sleep: noSleep })

    expect(fetcher).toHaveBeenCalledTimes(1)
    const [url, init] = fetcher.mock.calls[0]
    expect(url).toBe('https://storage.example.com/k')
    expect(init.method).toBe('PUT')
    expect(init.body).toBeInstanceOf(Blob)
    expect(init.headers).toEqual({ 'Content-Type': 'application/pdf' })
    // A presigned URL is signed by storage; forwarding the Bayan token would
    // leak it to a third-party host and invalidate the signature.
    expect(Object.keys(init.headers)).not.toContain('Authorization')
  })

  // D8 regression: the old raw `fetch` ignored response.ok, so a 403/500 was
  // recorded as a successful upload and the file was handed to the ingest API.
  it.each([400, 403, 404, 413, 500, 502])('throws on HTTP %i instead of reporting success', async (status) => {
    const fetcher = always(status, 'nope')
    await expect(
      uploadToPresignedUrl('https://storage.example.com/k', file(), { fetcher, sleep: noSleep }),
    ).rejects.toBeInstanceOf(PresignedUploadError)
  })

  it('carries the HTTP status on the error for an actionable message', async () => {
    const fetcher = always(507, 'quota')
    await expect(
      uploadToPresignedUrl('https://storage.example.com/k', file(), { fetcher, sleep: noSleep }),
    ).rejects.toMatchObject({ status: 507, expired: false })
  })

  it('retries a transient 5xx with backoff and can succeed', async () => {
    const sleeps: number[] = []
    const fetcher = fetcherReturning(res(500), res(503), res(200))
    await uploadToPresignedUrl('https://storage.example.com/k', file(), {
      fetcher,
      sleep: async (ms) => { sleeps.push(ms) },
    })
    expect(fetcher).toHaveBeenCalledTimes(3)
    // Exponential, starting from the base delay.
    expect(sleeps).toEqual([400, 800])
  })

  it('retries a dropped connection', async () => {
    const fetcher = vi.fn<PresignedFetcher>()
    fetcher.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    fetcher.mockResolvedValueOnce(res(200))
    await uploadToPresignedUrl('https://storage.example.com/k', file(), { fetcher, sleep: noSleep })
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('gives up after the attempt budget', async () => {
    const fetcher = vi.fn<PresignedFetcher>().mockResolvedValue(res(500))
    await expect(
      uploadToPresignedUrl('https://storage.example.com/k', file(), {
        fetcher,
        sleep: noSleep,
        maxAttempts: 2,
      }),
    ).rejects.toBeInstanceOf(PresignedUploadError)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  // A dead signature never recovers on its own, so retrying the same URL just
  // repeats the rejection. The caller must instead mint a fresh URL.
  it.each([
    [403, '<Error><Code>AccessDenied</Code><Message>Request has expired</Message></Error>'],
    [403, 'ExpiredToken'],
    [401, 'InvalidToken: signature does not match'],
  ])('flags HTTP %i with an expiry reason as expired and does not retry', async (status, body) => {
    const fetcher = fetcherReturning(res(status, body))
    await expect(
      uploadToPresignedUrl('https://storage.example.com/k', file(), { fetcher, sleep: noSleep }),
    ).rejects.toMatchObject({ expired: true })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  // A 403 that is not about the signature is a permission problem; retrying
  // cannot fix it, and it must not be misread as "get a new URL".
  it('does not treat a permission 403 as an expiry', async () => {
    const fetcher = fetcherReturning(res(403, 'Forbidden'))
    await expect(
      uploadToPresignedUrl('https://storage.example.com/k', file(), { fetcher, sleep: noSleep }),
    ).rejects.toMatchObject({ expired: false, status: 403 })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  // Regression: the permanent-4xx throw used to be caught by its own catch
  // block, which then treated it as transient and retried it anyway.
  it('does not retry a non-expiry 4xx', async () => {
    const fetcher = fetcherReturning(res(400, 'bad request'))
    await expect(
      uploadToPresignedUrl('https://storage.example.com/k', file(), { fetcher, sleep: noSleep }),
    ).rejects.toBeInstanceOf(PresignedUploadError)
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('reports each retry through onRetry', async () => {
    const reasons: string[] = []
    const fetcher = fetcherReturning(res(500), res(500), res(200))
    await uploadToPresignedUrl('https://storage.example.com/k', file(), {
      fetcher,
      sleep: noSleep,
      onRetry: (attempt, reason) => reasons.push(`${attempt}:${reason}`),
    })
    expect(reasons).toEqual(['1:transient', '2:transient'])
  })

  it('rejects an empty URL instead of issuing a request', async () => {
    const fetcher = fetcherReturning(res(200))
    await expect(
      uploadToPresignedUrl('', file(), { fetcher, sleep: noSleep }),
    ).rejects.toBeInstanceOf(PresignedUploadError)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('survives an unreadable error body', async () => {
    const fetcher = vi.fn<PresignedFetcher>().mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => { throw new Error('stream already consumed') },
    } as unknown as Response)
    await expect(
      uploadToPresignedUrl('https://storage.example.com/k', file(), {
        fetcher,
        sleep: noSleep,
        maxAttempts: 1,
      }),
    ).rejects.toMatchObject({ status: 500 })
  })
})