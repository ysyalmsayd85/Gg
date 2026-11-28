"use client"

import { motion } from "framer-motion"
import { AlertTriangle, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useLanguage } from "@/lib/hooks/use-language"

interface ErrorStateProps {
  icon?: React.ReactNode
  title?: string
  description?: string
  message?: string
  retryLabel?: string
  onRetry?: () => void
}

export function ErrorState({
  icon,
  title,
  description,
  message,
  retryLabel,
  onRetry,
}: ErrorStateProps) {
  const { t } = useLanguage()
  const resolvedDescription = description ?? message
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      role="alert"
      className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-2xl border border-destructive/30 bg-destructive/5 px-6 py-12 text-center"
    >
      <div className="flex size-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        {icon ?? <AlertTriangle className="size-8" aria-hidden="true" />}
      </div>
      <div className="max-w-sm">
        {title && <h3 className="text-lg font-bold text-foreground">{title}</h3>}
        {resolvedDescription && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{resolvedDescription}</p>}
      </div>
      {onRetry && (
        <Button variant="outline" onClick={onRetry} iconStart={<RotateCcw />}>
          {retryLabel ?? t('common.retry')}
        </Button>
      )}
    </motion.div>
  )
}
