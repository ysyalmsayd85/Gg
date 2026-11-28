"use client"

import { motion } from "framer-motion"
import { Inbox, MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

function NoResultsArt() {
  return (
    <svg viewBox="0 0 200 160" fill="none" className="h-40 w-auto" aria-hidden="true">
      <circle cx="86" cy="74" r="46" stroke="currentColor" strokeWidth="4" opacity="0.35" />
      <path d="M120 108l28 28" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
      <path d="M66 74h40M74 60h24M74 88h32" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
      <circle cx="86" cy="74" r="46" fill="currentColor" opacity="0.05" />
    </svg>
  )
}

function EmptyLibraryArt() {
  return (
    <svg viewBox="0 0 200 160" fill="none" className="h-40 w-auto" aria-hidden="true">
      <rect x="34" y="40" width="132" height="86" rx="8" stroke="currentColor" strokeWidth="4" opacity="0.35" />
      <path d="M34 66h132" stroke="currentColor" strokeWidth="4" opacity="0.35" />
      <rect x="52" y="80" width="18" height="34" rx="3" fill="currentColor" opacity="0.12" />
      <rect x="78" y="80" width="18" height="34" rx="3" fill="currentColor" opacity="0.2" />
      <rect x="104" y="80" width="18" height="34" rx="3" fill="currentColor" opacity="0.12" />
      <path d="M126 80l14 4-6 32-14-4z" fill="currentColor" opacity="0.2" />
      <path d="M100 26v-8M84 30l-4-6M116 30l4-6" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
    </svg>
  )
}

function OfflineArt() {
  return (
    <svg viewBox="0 0 200 160" fill="none" className="h-40 w-auto" aria-hidden="true">
      <path d="M40 96a30 30 0 0 1 30-30c2 0 4 .2 6 .6A38 38 0 0 1 150 74a26 26 0 0 1-4 52H70a30 30 0 0 1-30-30z" stroke="currentColor" strokeWidth="4" opacity="0.35" />
      <path d="M60 40l84 84" stroke="currentColor" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
    </svg>
  )
}

const artMap = {
  "no-results": NoResultsArt,
  "empty-library": EmptyLibraryArt,
  offline: OfflineArt,
}

type EmptyStateVariant = keyof typeof artMap | "default" | "prompts"

interface EmptyStatePrompt {
  label: string
  onSelect: (label: string) => void
}

interface EmptyStateProps {
  variant?: EmptyStateVariant
  icon?: React.ReactNode
  title?: string
  description?: string
  message?: string
  actionLabel?: string
  onAction?: () => void
  action?: React.ReactNode
  prompts?: EmptyStatePrompt[]
}

export function EmptyState({
  variant = "default",
  icon,
  title,
  description,
  message,
  actionLabel,
  onAction,
  action,
  prompts,
}: EmptyStateProps) {
  const resolvedDescription = description ?? message
  const Art = variant in artMap ? artMap[variant as keyof typeof artMap] : null

  if (variant === "prompts" && prompts && prompts.length > 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="flex flex-col items-center gap-5 px-4 py-8 text-center"
      >
        <div className="flex size-16 items-center justify-center rounded-full bg-primary/10">
          {icon ?? <MessageCircle className="size-8 text-primary" />}
        </div>
        <div className="max-w-sm">
          {title && <h2 className="text-xl font-bold text-foreground">{title}</h2>}
          {description && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{description}</p>}
        </div>
        <div className="grid w-full max-w-md grid-cols-2 gap-3">
          {prompts.map((prompt, index) => (
            <motion.button
              key={prompt.label}
              type="button"
              onClick={() => prompt.onSelect(prompt.label)}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05, type: "spring", stiffness: 300, damping: 26 }}
              whileTap={{ scale: 0.97 }}
              className="glass-surface rounded-2xl px-4 py-3.5 text-right text-sm font-medium leading-relaxed text-card-foreground shadow-sm transition-colors hover:text-primary"
            >
              {prompt.label}
            </motion.button>
          ))}
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className={cn(
        "flex flex-col items-center justify-center gap-4 px-6 py-16 text-center",
        variant === "default" && "rounded-2xl border border-dashed border-border",
      )}
      role="status"
    >
      {Art ? (
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 26 }}
          className="text-primary"
        >
          <Art />
        </motion.div>
      ) : (
        <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          {icon ?? <Inbox className="size-8" aria-hidden="true" />}
        </div>
      )}
      <div className="max-w-sm">
        {title && <h3 className="text-lg font-bold text-foreground glass-text-strong">{title}</h3>}
        {resolvedDescription && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground glass-text">{resolvedDescription}</p>}
      </div>
      {action}
      {actionLabel && onAction && !action && (
        <Button onClick={onAction} className="rounded-full">
          {actionLabel}
        </Button>
      )}
    </motion.div>
  )
}
