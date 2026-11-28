"use client"

import { AnimatePresence, motion } from "framer-motion"
import { X } from "lucide-react"
import { useState, useEffect, type FormEvent } from "react"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/hooks/use-language"

export type NewRequestValues = {
  title: string
  author: string
  notes: string
}

type NewRequestFormProps = {
  open: boolean
  onClose: () => void
  onSubmit?: (values: NewRequestValues) => void
  initialTitle?: string
  initialAuthor?: string
}

const emptyValues: NewRequestValues = { title: "", author: "", notes: "" }

const fieldClass =
  "w-full rounded-xl border border-input bg-background/70 px-4 py-2.5 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/30"

export function NewRequestForm({ open, onClose, onSubmit, initialTitle, initialAuthor }: NewRequestFormProps) {
  const { t } = useLanguage()
  const [values, setValues] = useState<NewRequestValues>({
    title: initialTitle ?? '',
    author: initialAuthor ?? '',
    notes: '',
  })
  const [error, setError] = useState(false)

  useEffect(() => {
    if (open && initialTitle) {
      setValues((v) => (v.title ? v : { ...v, title: initialTitle }))
    }
  }, [open, initialTitle])

  // R5-03: the author the `?bookId=` book resolves to, arriving a tick after the
  // form opens. Only fills a field the user has not already typed into.
  useEffect(() => {
    if (open && initialAuthor) {
      setValues((v) => (v.author ? v : { ...v, author: initialAuthor }))
    }
  }, [open, initialAuthor])

  function update<K extends keyof NewRequestValues>(key: K, value: string) {
    setValues((v) => ({ ...v, [key]: value }))
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!values.title.trim()) {
      setError(true)
      return
    }
    onSubmit?.(values)
    setValues(emptyValues)
    setError(false)
    onClose()
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <motion.div
            className="absolute inset-0 bg-foreground/40 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-request-title"
            className="glass-strong relative w-full max-w-lg rounded-t-3xl p-6 sm:rounded-3xl"
            initial={{ y: "100%", opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0.4 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
          >
            <span
              aria-hidden
              className="mx-auto mb-4 block h-1.5 w-12 rounded-full bg-muted-foreground/30 sm:hidden"
            />
            <div className="mb-5 flex items-center justify-between">
              <h2 id="new-request-title" className="text-xl font-bold text-card-foreground glass-text-strong">
                {t('request.new_request_title')}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={t('common.close')}
                className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="title" className="mb-1.5 block text-sm font-semibold text-card-foreground glass-text-strong">
                  {t('request.book_title')} <span className="text-status-failed">*</span>
                </label>
                <input
                  id="title"
                  value={values.title}
                  onChange={(e) => {
                    update("title", e.target.value)
                    if (error) setError(false)
                  }}
                  placeholder={t('request.title_placeholder')}
                  className={cn(fieldClass, error && "border-status-failed ring-2 ring-status-failed/30")}
                />
                {error && (
                  <p className="mt-1.5 text-xs font-medium text-status-failed">
                    {t('request.title_required')}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="author" className="mb-1.5 block text-sm font-semibold text-card-foreground glass-text-strong">
                  {t('request.author')} <span className="text-muted-foreground glass-text">{t('request.optional')}</span>
                </label>
                <input
                  id="author"
                  value={values.author}
                  onChange={(e) => update("author", e.target.value)}
                  placeholder={t('request.author_placeholder')}
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="notes" className="mb-1.5 block text-sm font-semibold text-card-foreground glass-text-strong">
                  {t('request.notes')} <span className="text-muted-foreground glass-text">{t('request.optional')}</span>
                </label>
                <textarea
                  id="notes"
                  value={values.notes}
                  onChange={(e) => update("notes", e.target.value)}
                  placeholder={t('request.notes_placeholder')}
                  rows={3}
                  className={cn(fieldClass, "resize-none")}
                />
              </div>

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-xl border border-input bg-background/60 px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/25 transition-transform hover:-translate-y-0.5 active:translate-y-0"
                >
                  {t('request.submit')}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
