"use client"

import { motion } from "framer-motion"
import { Check, Loader2, X } from "lucide-react"
import { cn } from "@/lib/utils"
import type { TimelineStep } from "@/lib/types/requests"

type RequestTimelineProps = {
  steps: TimelineStep[]
  className?: string
}

const dotStyles: Record<TimelineStep["state"], string> = {
  done: "bg-secondary text-secondary-foreground border-secondary",
  current: "bg-primary text-primary-foreground border-primary",
  upcoming: "bg-muted text-muted-foreground border-border",
  failed: "bg-status-failed text-status-failed-foreground border-status-failed",
}

function DotIcon({ state }: { state: TimelineStep["state"] }) {
  if (state === "done") return <Check size={13} strokeWidth={3} />
  if (state === "failed") return <X size={13} strokeWidth={3} />
  if (state === "current")
    return (
      <motion.span
        className="inline-flex"
        animate={{ rotate: 360 }}
        transition={{ duration: 1.6, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
      >
        <Loader2 size={13} strokeWidth={3} />
      </motion.span>
    )
  return <span className="size-1.5 rounded-full bg-current" />
}

export function RequestTimeline({ steps, className }: RequestTimelineProps) {
  return (
    <ol className={cn("relative space-y-5", className)}>
      {/* vertical guide line (RTL: sits on the right) */}
      <span
        aria-hidden
        className="absolute end-[13px] top-2 bottom-2 w-px bg-border"
      />
      {steps.map((step, i) => (
        <motion.li
          key={step.id}
          className="relative flex items-start gap-3 pe-9"
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.08, duration: 0.35 }}
        >
          <span
            className={cn(
              "absolute end-0 flex size-7 items-center justify-center rounded-full border-2",
              dotStyles[step.state],
            )}
          >
            <DotIcon state={step.state} />
          </span>
          <div className="pt-0.5">
            <p
              className={cn(
                "text-sm font-semibold leading-tight",
                step.state === "upcoming" && "text-muted-foreground font-medium",
                step.state === "failed" && "text-status-failed",
              )}
            >
              {step.label}
            </p>
            {step.timestamp && (
              <p className="mt-0.5 text-xs text-muted-foreground">{step.timestamp}</p>
            )}
          </div>
        </motion.li>
      ))}
    </ol>
  )
}
