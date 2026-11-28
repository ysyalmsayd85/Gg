"use client"

import { motion } from "framer-motion"
import { Check, Clock, RotateCcw, Search } from "lucide-react"
import { useLanguage } from "@/lib/hooks/use-language"
import { cn } from "@/lib/utils"
import { STATUS_LABELS, type RequestStatus } from "@/lib/types/requests"

type RequestProgressProps = {
  status: RequestStatus
  /** Show the status label next to the icon (badge mode). */
  showLabel?: boolean
  size?: "sm" | "md" | "lg"
  className?: string
}

const sizeMap = {
  sm: { box: "size-7", icon: 14 },
  md: { box: "size-9", icon: 18 },
  lg: { box: "size-12", icon: 24 },
}

const toneMap: Record<
  RequestStatus,
  { bg: string; ring: string; text: string }
> = {
  PENDING: {
    bg: "bg-status-pending/20",
    ring: "ring-status-pending/40",
    text: "text-status-pending-foreground",
  },
  PROCESSING: {
    bg: "bg-status-processing/15",
    ring: "ring-status-processing/40",
    text: "text-status-processing",
  },
  FULFILLED: {
    bg: "bg-status-fulfilled/15",
    ring: "ring-status-fulfilled/40",
    text: "text-status-fulfilled",
  },
  FAILED: {
    bg: "bg-status-failed/15",
    ring: "ring-status-failed/40",
    text: "text-status-failed",
  },
  QUEUED: {
    bg: "bg-status-pending/20",
    ring: "ring-status-pending/40",
    text: "text-status-pending-foreground",
  },
  REJECTED: {
    bg: "bg-status-failed/15",
    ring: "ring-status-failed/40",
    text: "text-status-failed",
  },
}

function StatusIcon({ status, size }: { status: RequestStatus; size: number }) {
  if (status === "PENDING") {
    return (
      <motion.span
        className="inline-flex"
        animate={{ scale: [1, 1.18, 1], opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 1.6, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
      >
        <Clock size={size} strokeWidth={2.5} />
      </motion.span>
    )
  }

  if (status === "PROCESSING") {
    return (
      <motion.span
        className="inline-flex"
        animate={{ rotate: 360 }}
        transition={{ duration: 2.4, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
      >
        <Search size={size} strokeWidth={2.5} />
      </motion.span>
    )
  }

  if (status === "FULFILLED") {
    return (
      <motion.span
        className="inline-flex"
        initial={{ scale: 0, rotate: -30 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 14 }}
      >
        <Check size={size} strokeWidth={3} />
      </motion.span>
    )
  }

  return <RotateCcw size={size} strokeWidth={2.5} />
}

export function RequestProgress({
  status,
  showLabel = false,
  size = "md",
  className,
}: RequestProgressProps) {
  const { t } = useLanguage()
  const s = sizeMap[size]
  const tone = toneMap[status]

  const indicator = (
    <span
      className={cn(
        "relative inline-flex items-center justify-center rounded-full ring-1",
        s.box,
        tone.bg,
        tone.ring,
        tone.text,
      )}
    >
      {/* Radar sweep ring for active searches */}
      {status === "PROCESSING" && (
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-full border-2 border-status-processing/50 border-t-transparent"
          animate={{ rotate: 360 }}
          transition={{ duration: 1.1, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
        />
      )}
      {/* Pulse halo for pending */}
      {status === "PENDING" && (
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-full bg-status-pending/30"
          animate={{ scale: [1, 1.5], opacity: [0.5, 0] }}
          transition={{ duration: 1.8, repeat: Number.POSITIVE_INFINITY, ease: "easeOut" }}
        />
      )}
      <StatusIcon status={status} size={s.icon} />
    </span>
  )

  if (!showLabel) return <span className={className}>{indicator}</span>

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full py-1 pe-3 ps-1",
        tone.bg,
        tone.text,
        className,
      )}
    >
      {indicator}
      <span className="text-sm font-semibold">{t(STATUS_LABELS[status])}</span>
    </span>
  )
}
