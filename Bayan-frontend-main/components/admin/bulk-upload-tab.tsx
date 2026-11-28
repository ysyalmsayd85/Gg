'use client'

import { useState, useCallback, useRef } from 'react'
import { Upload, FileText, CheckCircle2, XCircle, Loader2 } from 'lucide-react'
import { adminApi } from '@/lib/api/admin'
import { uploadToPresignedUrl, PresignedUploadError, type PresignedUploadOptions } from '@/lib/api/presigned-upload'
import { useLanguage } from '@/lib/hooks/use-language'

type UploadFile = {
  file: File
  status: 'pending' | 'uploading' | 'uploaded' | 'error' | 'ingesting' | 'done'
  objectKey?: string
  error?: string
}

/**
 * D8: `uploadTransport` is injectable so the presigned-PUT path can be driven
 * by a stub fetcher in tests (and swapped by a host integration). The admin
 * container renders this with no props, so the production behaviour is the
 * default: real `fetch`, three attempts, exponential backoff.
 */
export function BulkUploadTab({ uploadTransport }: { uploadTransport?: PresignedUploadOptions } = {}) {
  const { t } = useLanguage()
  const [files, setFiles] = useState<UploadFile[]>([])
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? [])
    setFiles((prev) => [
      ...prev,
      ...selected.map((file) => ({ file, status: 'pending' as const })),
    ])
    if (e.target) e.target.value = ''
  }, [])

  const handleRemove = useCallback((index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const handleUpload = useCallback(async () => {
    const pending = files.filter((f) => f.status === 'pending')
    if (pending.length === 0) return

    setUploading(true)
    try {
      const fileMetas = pending.map((f) => ({
        filename: f.file.name,
        size_bytes: f.file.size,
        content_type: f.file.type || 'application/octet-stream',
      }))

      const uploadUrls = adminApi.getUploadUrls
      const ingest = adminApi.createIngestJobs

      // D8: the presigned PUT goes through the refresh-aware transport, which
      // verifies the status, retries transient failures, and tells us when the
      // URL's signature has expired so a fresh one can be minted below. The
      // raw global `fetch` used to treat a 403 as a success.
      const putFile = async (
        file: File,
        presignedUrl: string,
        fetchUrl: () => Promise<string>,
      ): Promise<string> => {
        let url: string | null = presignedUrl
        for (let round = 0; round < 2; round++) {
          const target = url ?? (await fetchUrl())
          try {
            await uploadToPresignedUrl(target, file, uploadTransport)
            return target
          } catch (err) {
            const expired = err instanceof PresignedUploadError && err.expired
            if (!expired || round === 1) throw err
            // Mint a new presigned URL and try once more.
            url = null
          }
        }
        return url ?? presignedUrl
      }

      const urlRes = await uploadUrls(fileMetas)
      const items = urlRes.data.items

      const updatedFiles: UploadFile[] = [...files]
      const ingestItems: { object_key: string; filename: string }[] = []

      for (let i = 0; i < pending.length; i++) {
        const pendingIdx = files.indexOf(pending[i])
        const urlItem = items[i]

        if (urlItem.error || !urlItem.upload_url) {
          updatedFiles[pendingIdx] = { ...pending[i], status: 'error', error: urlItem.error ?? t('admin.no_upload_url') }
          continue
        }

        updatedFiles[pendingIdx] = { ...pending[i], status: 'uploading' }
        setFiles([...updatedFiles])

        try {
          const usedUrl = await putFile(pending[i].file, urlItem.upload_url, async () => {
            const fresh = await uploadUrls([{
              filename: pending[i].file.name,
              size_bytes: pending[i].file.size,
              content_type: pending[i].file.type || 'application/octet-stream',
            }])
            const freshItem = fresh.data.items[0]
            if (freshItem.error || !freshItem.upload_url) {
              throw new PresignedUploadError(freshItem.error ?? t('admin.no_upload_url'), null, false)
            }
            return freshItem.upload_url
          })

          const objectKey = urlItem.object_key ?? extractObjectKey(usedUrl)
          if (!objectKey) {
            throw new PresignedUploadError(t('admin.upload_no_object_key'), null, false)
          }
          updatedFiles[pendingIdx] = { ...pending[i], status: 'uploaded', objectKey }
          ingestItems.push({ object_key: objectKey, filename: pending[i].file.name })
        } catch (err) {
          updatedFiles[pendingIdx] = { ...pending[i], status: 'error', error: describeUploadError(err, t) }
        }
      }

      setFiles([...updatedFiles])

      if (ingestItems.length > 0) {
        for (const uf of updatedFiles) {
          if (uf.status === 'uploaded') uf.status = 'ingesting'
        }
        setFiles([...updatedFiles])

        const ingestRes = await ingest(ingestItems)
        for (const job of ingestRes.data.jobs) {
          const idx = updatedFiles.findIndex((f) => f.objectKey === job.object_key)
          if (idx >= 0) {
            updatedFiles[idx] = { ...updatedFiles[idx], status: job.error_detail ? 'error' : 'done', error: job.error_detail ?? undefined }
          }
        }
        setFiles([...updatedFiles])
      }
    } catch (err) {
      const msg = describeUploadError(err, t)
      setFiles((prev) => prev.map((f) => f.status === 'pending' ? { ...f, status: 'error', error: msg } : f))
    } finally {
      setUploading(false)
    }
  }, [files, t, uploadTransport])

  const statusIcon = (status: UploadFile['status']) => {
    switch (status) {
      case 'uploading':
      case 'ingesting':
        return <Loader2 className="size-4 animate-spin text-primary" />
      case 'uploaded':
      case 'done':
        return <CheckCircle2 className="size-4 text-secondary" />
      case 'error':
        return <XCircle className="size-4 text-destructive" />
      default:
        return <FileText className="size-4 text-muted-foreground" />
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {t('admin.bulk_upload_desc')}
        </p>
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.epub,.mobi,.fb2,.txt,.docx"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 rounded-xl bg-accent/30 px-4 py-2 text-sm font-bold text-foreground hover:bg-accent/60"
          >
            <Upload className="size-4" />
            {t('admin.select_files')}
          </button>
          {files.length > 0 && (
            <button
              type="button"
              onClick={handleUpload}
              disabled={uploading || files.every((f) => f.status !== 'pending')}
              className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
            >
              {uploading ? t('common.loading') : t('admin.upload_and_ingest')}
            </button>
          )}
        </div>
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((f, i) => (
            <div key={`${f.file.name}-${i}`} className="glass flex items-center gap-3 rounded-xl px-4 py-3">
              {statusIcon(f.status)}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground glass-text">{f.file.name}</p>
                <p className="text-xs text-muted-foreground glass-text">
                  {(f.file.size / 1024 / 1024).toFixed(1)} MB
                  {f.error && <span className="ml-2 text-destructive">{f.error}</span>}
                </p>
              </div>
              {f.status === 'pending' && (
                <button
                  type="button"
                  onClick={() => handleRemove(i)}
                  className="text-xs text-muted-foreground hover:text-destructive glass-text"
                >
                  {t('common.cancel')}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {files.length === 0 && (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {t('admin.no_files_selected')}
        </p>
      )}
    </div>
  )
}

/**
 * Best-effort object key from a presigned URL, used only when the upload-urls
 * response omitted `object_key`. Presigned URLs carry the key in the path;
 * query parameters are signature material and are ignored.
 */
function extractObjectKey(url: string): string | null {
  try {
    const path = new URL(url).pathname.replace(/^\/+/, '')
    return path.length > 0 ? decodeURIComponent(path) : null
  } catch {
    return null
  }
}

type TFn = ReturnType<typeof useLanguage>['t']

/**
 * Turn any thrown value into a message the admin can act on. Storage-level
 * failures keep their status so a 403 is distinguishable from a dropped
 * connection; anything unrecognised falls back to the generic label.
 */
function describeUploadError(err: unknown, t: TFn): string {
  if (err instanceof PresignedUploadError) {
    if (err.status !== null) return t('admin.upload_failed_status', { status: err.status })
    if (err.message) return err.message
    return t('admin.upload_failed')
  }
  if (err instanceof Error && err.message) return err.message
  return t('admin.upload_failed')
}
