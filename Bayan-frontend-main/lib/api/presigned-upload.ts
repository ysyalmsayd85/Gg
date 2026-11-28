/**
 * Presigned-URL upload transport for the admin bulk-upload pipeline.
 *
 * D8: the bulk-upload tab used to call the global `fetch` directly for the
 * `PUT` to a presigned storage URL. That bypassed the apiClient's error
 * handling in three ways that all failed silently:
 *
 *  1. `response.ok` was never checked — a 403/500 from storage was recorded as
 *     a successful upload and the file was handed to the ingest endpoint.
 *  2. No retry, so a single dropped connection lost the file.
 *  3. When the presigned URL had expired (storage returns 403 with an
 *     `ExpiredToken` code) there was no way back: the same dead URL was never
 *     retried and the admin had to re-select every file by hand.
 *
 * A presigned URL is signed by the storage provider, so attaching the
 * Bayan access token to it would both leak the token to a third-party host and
 * break the signature check. The refresh path here is therefore the *URL*:
 * on 401/403 the caller is told to mint a fresh presigned URL and try again,
 * rather than silently failing or re-sending a dead URL.
 *
 * The fetcher is injectable so the transport can be unit-tested without a
 * network and so a host application can substitute its own implementation.
 */

/** Minimal shape of the `fetch` this transport depends on. */
export type PresignedFetcher = (
  url: string,
  init: RequestInit,
) => Promise<Response>

export class PresignedUploadError extends Error {
  /** HTTP status when the failure came back from the storage provider. */
  readonly status: number | null
  /** True when the URL's signature/validity window looks spent. */
  readonly expired: boolean

  constructor(message: string, status: number | null, expired: boolean) {
    super(message)
    this.name = 'PresignedUploadError'
    this.status = status
    this.expired = expired
  }
}

const DEFAULT_MAX_ATTEMPTS = 3
const DEFAULT_BASE_DELAY_MS = 400

function isExpiredResponse(status: number, body: string): boolean {
  if (status !== 401 && status !== 403) return false
  return /expired|expire|signature ?does ?not ?match|invalid ?token|access ?denied/i.test(body)
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Read the body defensively — an empty/error body must not mask the status. */
async function safeBody(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, 500)
  } catch {
    return ''
  }
}

export interface PresignedUploadOptions {
  /** Defaults to the global `fetch`. */
  fetcher?: PresignedFetcher
  /** Total attempts, including the first. Defaults to 3. */
  maxAttempts?: number
  /** Base backoff in ms; attempt *n* waits `base * 2^(n-1)`. Defaults to 400. */
  baseDelayMs?: number
  /** Overridable so tests do not wait in real time. */
  sleep?: (ms: number) => Promise<void>
  /** Called before each retry, e.g. to move the row back to "uploading". */
  onRetry?: (attempt: number, reason: 'expired' | 'transient') => void
}

/**
 * `PUT` a file to a presigned URL, retrying transient failures and
 * **throwing** on anything that did not succeed.
 *
 * @throws {PresignedUploadError} when the upload did not complete. `expired`
 *   is true when the caller should mint a fresh presigned URL.
 */
export async function uploadToPresignedUrl(
  url: string,
  file: Blob,
  options: PresignedUploadOptions = {},
): Promise<void> {
  const {
    fetcher = ((target: string, init: RequestInit) => fetch(target, init)) as PresignedFetcher,
    maxAttempts = DEFAULT_MAX_ATTEMPTS,
    baseDelayMs = DEFAULT_BASE_DELAY_MS,
    sleep = delay,
    onRetry,
  } = options

  if (!url) {
    throw new PresignedUploadError('Missing upload URL', null, false)
  }

  const contentType = file.type || 'application/octet-stream'
  let lastError: PresignedUploadError | null = null

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let failure: PresignedUploadError | null = null
    let permanent = false

    try {
      const response = await fetcher(url, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': contentType },
      })

      if (response.ok) return

      const body = await safeBody(response)
      const expired = isExpiredResponse(response.status, body)
      failure = new PresignedUploadError(
        `Upload failed with status ${response.status}`,
        response.status,
        expired,
      )
      // An expired signature never fixes itself, and a non-expiry 4xx is a
      // permanent client error — retrying either just repeats the rejection.
      permanent = expired || (response.status >= 400 && response.status < 500)
      if (permanent) throw failure
    } catch (err) {
      failure =
        err instanceof PresignedUploadError
          ? err
          : new PresignedUploadError(
              err instanceof Error ? err.message : 'Upload failed',
              null,
              false,
            )
    }

    // Expired signatures are the caller's cue to mint a fresh URL; every other
    // permanent 4xx can only be fixed by the admin changing the request.
    if (failure.expired || permanent) throw failure

    lastError = failure

    if (attempt < maxAttempts) {
      onRetry?.(attempt, 'transient')
      await sleep(baseDelayMs * Math.pow(2, attempt - 1))
    }
  }

  throw lastError ?? new PresignedUploadError('Upload failed', null, false)
}