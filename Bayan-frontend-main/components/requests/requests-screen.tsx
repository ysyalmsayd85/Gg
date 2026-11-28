"use client"

import { AnimatePresence, motion } from "framer-motion"
import { BookMarked, Plus } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import type { BookRequest } from "@/lib/types/requests"
import { RequestCard } from "./request-card"
import { NewRequestForm, type NewRequestValues } from "./new-request-form"
import { EmptyState } from "./empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { useLanguage } from "@/lib/hooks/use-language"

type RequestsScreenProps = {
  initialRequests?: BookRequest[]
  onSubmit?: (values: NewRequestValues) => Promise<void>
  initialTitle?: string
  initialAuthor?: string
  onCancel?: (id: string) => void
  error?: string | null
  onRetry?: () => void
  loading?: boolean
}

const listVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09 } },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const } },
}

export function RequestsScreen({ initialRequests = [], onSubmit, initialTitle, initialAuthor, onCancel, error, onRetry, loading = false }: RequestsScreenProps) {
  const { t } = useLanguage()
  const [requests, setRequests] = useState<BookRequest[]>(initialRequests)
  const [formOpen, setFormOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    setRequests(initialRequests)
  }, [initialRequests])

  const { active, past } = useMemo(() => {
    return {
      active: requests.filter((r) => r.status === "PENDING" || r.status === "PROCESSING" || r.status === "QUEUED"),
      past: requests.filter((r) => r.status === "FULFILLED" || r.status === "FAILED" || r.status === "REJECTED"),
    }
  }, [requests])

  async function handleSubmit(values: NewRequestValues) {
    if (!onSubmit) return
    // `submitting` was previously write-only; it gates re-entry so a second
    // submit cannot fire while the first is still in flight.
    if (submitting) return
    setSubmitting(true)
    try {
      await onSubmit(values)
      setFormOpen(false)
    } catch (err) {
      // Error is handled by the parent container via toast
      throw err
    } finally {
      setSubmitting(false)
    }
  }

  const isEmpty = requests.length === 0

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 pb-28 pt-8 sm:px-6">
      <header className="mb-8 flex items-center gap-3">
        <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
          <BookMarked size={22} />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t('request.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('request.subtitle')}</p>
        </div>
      </header>

      {error ? (
        <ErrorState title={t('errors.generic')} description={error} onRetry={onRetry} />
      ) : loading ? (
        // Without this the empty state flashed for the whole duration of the
        // initial fetch, so "no requests yet" was shown before the list loaded.
        <div className="space-y-4" aria-busy="true" aria-label={t('request.loading')}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              data-testid="request-loading-skeleton"
              className="glass h-32 animate-pulse rounded-2xl"
            />
          ))}
        </div>
      ) : isEmpty ? (
        <EmptyState onNewRequest={() => setFormOpen(true)} />
      ) : (
        <div className="space-y-8">
          {active.length > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-muted-foreground">
                <span className="size-2 rounded-full bg-status-processing" />
                {t('request.active_requests', { count: active.length })}
              </h2>
              <motion.div
                className="space-y-4"
                variants={listVariants}
                initial="hidden"
                animate="show"
              >
                {active.map((req) => (
                  <motion.div key={req.id} variants={itemVariants} layout>
                    <RequestCard request={req} onCancel={onCancel} />
                  </motion.div>
                ))}
              </motion.div>
            </section>
          )}

          {past.length > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-muted-foreground">
                <span className="size-2 rounded-full bg-muted-foreground/50" />
                {t('request.past_requests', { count: past.length })}
              </h2>
              <motion.div
                className="space-y-4"
                variants={listVariants}
                initial="hidden"
                animate="show"
              >
                {past.map((req) => (
                  <motion.div key={req.id} variants={itemVariants} layout>
                    <RequestCard request={req} onCancel={onCancel} />
                  </motion.div>
                ))}
              </motion.div>
            </section>
          )}
        </div>
      )}

      {/* Floating Action Button */}
      <AnimatePresence>
        {!formOpen && (
          <motion.button
            type="button"
            onClick={() => setFormOpen(true)}
            className="fixed bottom-6 start-6 z-40 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-4 font-bold text-primary-foreground shadow-xl shadow-primary/30"
            initial={{ scale: 0, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 20, delay: 0.3 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Plus size={20} strokeWidth={2.5} />
            <span className="text-sm">{t('request.new_request')}</span>
          </motion.button>
        )}
      </AnimatePresence>

      <NewRequestForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSubmit}
        initialTitle={initialTitle}
        initialAuthor={initialAuthor}
      />
    </main>
  )
}
