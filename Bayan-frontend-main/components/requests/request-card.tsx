"use client"

import { motion } from "framer-motion"
import { CalendarDays, ChevronLeft, Clock3, User, X } from "lucide-react"
import { useState } from "react"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/hooks/use-language"
import type { BookRequest } from "@/lib/types/requests"
import { RequestProgress } from "./request-progress"
import { RequestTimeline } from "./request-timeline"
import { Card, CardContent } from "@/components/ui/card"

type RequestCardProps = {
  request: BookRequest
  className?: string
  onCancel?: (id: string) => void
}

const barColor: Record<BookRequest["status"], string> = {
  PENDING: "bg-status-pending",
  PROCESSING: "bg-status-processing",
  FULFILLED: "bg-status-fulfilled",
  FAILED: "bg-status-failed",
  QUEUED: "bg-status-pending",
  REJECTED: "bg-status-failed",
}

export function RequestCard({ request, className, onCancel }: RequestCardProps) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const isActive = request.status === "PENDING" || request.status === "PROCESSING"

  return (
    <motion.article layout className={cn("relative overflow-hidden", className)}>
      <Card className="glass">
        <CardContent>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-bold text-card-foreground text-balance glass-text-strong">
            {request.title}
          </h3>
          {request.author && (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground glass-text">
              <User size={14} />
              {request.author}
            </p>
          )}
        </div>
        <RequestProgress status={request.status} showLabel size="sm" />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="flex items-center gap-1.5 text-muted-foreground glass-text">
          <CalendarDays size={15} className="text-primary" />
          <dt className="sr-only">{t('request.request_date')}</dt>
          <dd>{request.dateRequested}</dd>
        </div>
        {request.estimatedTimeRemaining && (
          <div className="flex items-center gap-1.5 text-muted-foreground glass-text">
            <Clock3 size={15} className="text-secondary" />
            <dt className="sr-only">{t('request.time_remaining')}</dt>
            <dd className="truncate">{request.estimatedTimeRemaining}</dd>
          </div>
        )}
      </dl>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary transition-colors hover:text-primary/80"
        aria-expanded={open}
      >
        {open ? t('request.hide_timeline') : t('request.show_timeline')}
        <motion.span animate={{ rotate: open ? -90 : 0 }} className="inline-flex">
          <ChevronLeft size={16} />
        </motion.span>
      </button>

      {request.status === "PENDING" && request.id && onCancel && (
        <button
          type="button"
          onClick={() => onCancel(request.id)}
          className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-destructive/30 px-3 py-1 text-xs font-medium text-destructive transition-colors hover:bg-destructive/5"
        >
          <X size={12} />
          {t('request.cancel')}
        </button>
      )}

      <motion.div
        initial={false}
        animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className="overflow-hidden"
      >
        <div className="pt-5">
          <RequestTimeline steps={request.timeline} />
        </div>
      </motion.div>

      {/* Active search progress bar */}
      {isActive && typeof request.progress === "number" && (
        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground glass-text">
            <span>{t('request.search_progress')}</span>
            <span className="font-semibold tabular-nums">{request.progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <motion.div
              className={cn("h-full rounded-full", barColor[request.status])}
              initial={{ width: 0 }}
              animate={{ width: `${request.progress}%` }}
              transition={{ duration: 0.9, ease: "easeOut" }}
            />
          </div>
        </div>
      )}
      </CardContent>
      </Card>
    </motion.article>
  )
}
