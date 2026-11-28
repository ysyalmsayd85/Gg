'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { AlertTriangle, X, CheckCircle } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useLanguage } from '@/lib/hooks/use-language'
import { reportApi, ReportOut } from '@/lib/api/report'

type ReportDialogProps = {
  open: boolean
  onClose: () => void
  bookId?: number
}

export function ReportDialog({ open, onClose, bookId }: ReportDialogProps) {
  const { t } = useLanguage()
  const [reason, setReason] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [report, setReport] = useState<ReportOut | null>(null)
  const [error, setError] = useState<string | null>(null)
  const prevOpen = useRef(open)
  const dialogRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (open) {
      triggerRef.current = document.activeElement as HTMLButtonElement
      requestAnimationFrame(() => {
        dialogRef.current?.focus()
      })
    } else if (triggerRef.current) {
      triggerRef.current.focus()
      triggerRef.current = null
    }
  }, [open])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && !submitting) {
      handleClose()
      return
    }
    if (e.key === 'Tab') {
      const dialog = dialogRef.current
      if (!dialog) return
      const focusable = dialog.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
  }, [submitting])

  useEffect(() => {
    if (prevOpen.current && !open) {
      setReason('')
      setDescription('')
      setSubmitted(false)
      setReport(null)
      setError(null)
    }
    prevOpen.current = open
  }, [open])

  const handleSubmit = async () => {
    if (!reason.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      if (bookId) {
        const response = await reportApi.reportBook(bookId, { reason: reason.trim(), description: description.trim() || undefined })
        setReport(response.data)
      }
      setSubmitted(true)
    } catch {
      setError(t('report.error'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleClose = () => {
    setReason('')
    setDescription('')
    setSubmitted(false)
    setReport(null)
    setError(null)
    onClose()
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={handleClose}
        >
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={t('report.title')}
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleKeyDown}
            className="flex w-full max-w-md flex-col gap-4 rounded-2xl bg-card p-6 shadow-xl outline-none"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="size-5 text-destructive" />
                <h2 className="font-heading text-lg font-bold text-card-foreground">
                  {t('report.title')}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label={t('aria.close')}
                className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>

            {submitted ? (
              <div className="flex flex-col items-center gap-3 py-6 text-center">
                <div className="grid size-12 place-items-center rounded-full bg-green-100">
                  <CheckCircle className="size-6 text-green-600" />
                </div>
                <p className="text-sm text-muted-foreground">{t('report.thanks')}</p>
                {report && (
                  <div className="rounded-xl bg-muted p-3 text-xs text-muted-foreground">
                    <p>Report ID: {report.id}</p>
                    <p>Status: {report.status}</p>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="mt-2 rounded-full bg-primary px-6 py-2 text-sm font-semibold text-primary-foreground"
                >
                  {t('common.close')}
                </button>
              </div>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">{t('report.instruction')}</p>
                <div className="flex flex-col gap-3">
                  <div>
                    <label
                      htmlFor="report-reason"
                      className="mb-1 block text-xs font-medium text-card-foreground"
                    >
                      {t('report.reason')}
                    </label>
                    <select
                      id="report-reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                    >
                      <option value="">{t('report.select_reason')}</option>
                      <option value="copyright">{t('report.reason_copyright')}</option>
                      <option value="inappropriate">{t('report.reason_inappropriate')}</option>
                      <option value="inaccurate">{t('report.reason_inaccurate')}</option>
                      <option value="spam">{t('report.reason_spam')}</option>
                      <option value="other">{t('report.reason_other')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-card-foreground">
                      {t('report.description')}
                    </label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={3}
                      maxLength={1000}
                      placeholder={t('report.description_placeholder')}
                      className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                    />
                  </div>
                </div>

                {error && (
                  <p className="text-sm text-destructive">{error}</p>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="flex-1 rounded-full border border-border px-4 py-2.5 text-sm font-semibold text-card-foreground hover:bg-muted"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={!reason.trim() || submitting}
                    className="flex-1 rounded-full bg-destructive px-4 py-2.5 text-sm font-semibold text-destructive-foreground disabled:opacity-50"
                  >
                    {submitting ? t('common.submitting') : t('report.submit')}
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
