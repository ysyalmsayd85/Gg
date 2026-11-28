'use client'

import { useState, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, FileText, CheckCircle } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { publishApi, SubmitBookPayload, SubmissionOut } from '@/lib/api/publish'
import { SubmissionsList } from './submissions-list'
import { cn } from '@/lib/utils'

const LICENSE_TYPES = [
  { value: 'public_domain', label: 'Public Domain' },
  { value: 'cc_by', label: 'CC BY' },
  { value: 'cc_by_sa', label: 'CC BY-SA' },
  { value: 'cc_by_nc', label: 'CC BY-NC' },
  { value: 'cc_by_nd', label: 'CC BY-ND' },
  { value: 'cc_by_nc_sa', label: 'CC BY-NC-SA' },
  { value: 'cc_by_nc_nd', label: 'CC BY-NC-ND' },
  { value: 'proprietary', label: 'Proprietary' },
]

export function PublishContainer() {
  const { t } = useLanguage()
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('')
  const [licenseType, setLicenseType] = useState('public_domain')
  const [licenseUrl, setLicenseUrl] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [submissions, setSubmissions] = useState<SubmissionOut[]>([])
  const [loadingSubmissions, setLoadingSubmissions] = useState(false)

  // T3.2: the cover picker is intentionally absent. The backend contract
  // (SubmitBookIn in docs/handoff/openapi.json) has no cover field, so a
  // chosen cover could never reach the server — re-add the picker only once
  // the endpoint accepts a cover_url (or multipart) and persists it.
  const loadSubmissions = useCallback(() => {
    let cancelled = false
    setLoadingSubmissions(true)
    publishApi.getMySubmissions({ limit: 20 })
      .then((res) => {
        if (!cancelled) setSubmissions(res.data.submissions)
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoadingSubmissions(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => loadSubmissions(), [loadSubmissions])

  const handleSubmit = async () => {
    if (!title.trim() || !author.trim() || !file) return
    setSubmitting(true)
    setError(null)

    try {
      const uploadResult = await publishApi.getUploadUrl({
        filename: file.name,
        size_bytes: file.size,
        content_type: file.type || 'application/octet-stream',
      })

      const item = uploadResult.data.items[0]
      if (item.error) {
        setError(item.error)
        return
      }

      if (!item.upload_url) {
        setError(t('publish.upload_url_error'))
        return
      }

      // The presigned PUT goes straight to object storage, so it bypasses
      // apiClient on purpose. Its response still has to be checked: a 403/500
      // here used to be discarded and the submit went on to reference a file
      // that was never stored.
      const upload = await fetch(item.upload_url, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
      })
      if (!upload.ok) {
        setError(t('publish.upload_failed'))
        return
      }

      const fileUrl = (() => {
        try {
          const url = new URL(item.upload_url)
          return url.origin + url.pathname
        } catch {
          return item.upload_url.split('?')[0]
        }
      })()
      const payload: SubmitBookPayload = {
        title: title.trim(),
        author: author.trim(),
        description: description.trim() || undefined,
        tags: tags.trim() || undefined,
        file_url: fileUrl,
        file_size_mb: Math.round((file.size / (1024 * 1024)) * 100) / 100,
        license_type: licenseType,
        license_url: licenseUrl.trim() || undefined,
      }

      await publishApi.submitBook(payload)
      setSuccess(true)
      loadSubmissions()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('publish.submit_error'))
    } finally {
      setSubmitting(false)
    }
  }

  if (success) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col items-center justify-center gap-4 px-4 py-8">
        <CheckCircle className="size-16 text-green-500" />
        <h1 className="font-heading text-xl font-bold text-foreground">
          {t('publish.success_title') || 'Book Submitted!'}
        </h1>
        <p className="text-sm text-muted-foreground text-center">
          {t('publish.success_message') || 'Your book has been submitted for review. You can track its status in your submissions.'}
        </p>
        <div className="flex gap-3 mt-4">
          <button
            onClick={() => router.push('/library/submissions')}
            className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground"
          >
            {t('publish.view_submissions') || 'View Submissions'}
          </button>
          <button
            onClick={() => {
              setSuccess(false)
              setTitle('')
              setAuthor('')
              setDescription('')
              setTags('')
              setLicenseType('public_domain')
              setLicenseUrl('')
              setFile(null)
            }}
            className="rounded-full border border-border px-6 py-3 text-sm font-semibold text-foreground"
          >
            {t('publish.submit_another') || 'Submit Another'}
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <div className="flex items-center gap-3">
        <div className="grid size-12 place-items-center rounded-2xl bg-primary/10">
          <Upload className="size-6 text-primary" />
        </div>
        <div>
          <h1 className="font-heading text-xl font-bold text-foreground">
            {t('publish.title')}
          </h1>
          <p className="text-sm text-muted-foreground">{t('publish.subtitle')}</p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor="publish-title" className="mb-1 block text-sm font-medium text-foreground">{t('publish.book_title')}</label>
          <input
            id="publish-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
          />
        </div>

        <div>
          <label htmlFor="publish-author" className="mb-1 block text-sm font-medium text-foreground">{t('publish.author_name')}</label>
          <input
            id="publish-author"
            type="text"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
          />
        </div>

        <div>
          <label htmlFor="publish-description" className="mb-1 block text-sm font-medium text-foreground">{t('publish.description')}</label>
          <textarea
            id="publish-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
          />
        </div>

        <div>
          <label htmlFor="publish-tags" className="mb-1 block text-sm font-medium text-foreground">{t('publish.tags')}</label>
          <input
            id="publish-tags"
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder={t('publish.tags_placeholder')}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
          />
        </div>

        <div>
          <label htmlFor="publish-license-type" className="mb-1 block text-sm font-medium text-foreground">{t('publish.license_type')}</label>
          <select
            id="publish-license-type"
            value={licenseType}
            onChange={(e) => setLicenseType(e.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
          >
            {LICENSE_TYPES.map((lic) => (
              <option key={lic.value} value={lic.value}>{lic.label}</option>
            ))}
          </select>
        </div>

        {(licenseType === 'proprietary' || licenseType.startsWith('cc_')) && (
          <div>
            <label htmlFor="publish-license-url" className="mb-1 block text-sm font-medium text-foreground">{t('publish.license_url')}</label>
            <input
              id="publish-license-url"
              type="url"
              value={licenseUrl}
              onChange={(e) => setLicenseUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-sm font-medium text-foreground">{t('publish.manuscript')}</label>
          <label
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              const dropped = e.dataTransfer.files?.[0]
              if (dropped) setFile(dropped)
            }}
            className={cn(
              "flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6",
              dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary",
            )}
          >
            <FileText className="size-8 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">
              {file ? file.name : t('publish.upload_manuscript')}
            </span>
            <input
              type="file"
              accept=".pdf,.epub,.docx,.txt,.mobi"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <button
        type="button"
        onClick={handleSubmit}
        disabled={!title.trim() || !author.trim() || !file || submitting}
        className="w-full rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
      >
        {submitting ? t('common.submitting') : t('publish.submit')}
      </button>

      {submissions.length > 0 && (
        <section className="mt-4">
          <h2 className="mb-3 text-lg font-bold text-foreground">
            {t('publish.my_submissions')}
          </h2>
          <SubmissionsList submissions={submissions} loading={loadingSubmissions} />
        </section>
      )}

      {!loadingSubmissions && submissions.length === 0 && (
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {t('publish.no_submissions')}
        </p>
      )}
    </main>
  )
}
