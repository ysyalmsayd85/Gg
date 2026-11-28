"use client"

import { RefreshCw } from "lucide-react"
import { cn } from "@/lib/utils"

type TranslateFn = (key: string, params?: Record<string, string | number>) => string

export interface TabEmptyStateProps {
  icon: React.ElementType
  title: string
  description: string
  /** Compact variant drops the heading and shrinks padding (used inside sub-lists). */
  compact?: boolean
}

export function TabLoading({ t }: { t: TranslateFn }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        <span className="text-sm text-muted-foreground">{t("common.loading")}</span>
      </div>
    </div>
  )
}

export function TabRefreshButton({
  t,
  refreshing,
  onRefresh,
}: {
  t: TranslateFn
  refreshing: boolean
  onRefresh: () => void
}) {
  return (
    <button
      type="button"
      onClick={onRefresh}
      disabled={refreshing}
      className="flex items-center gap-2 rounded-xl bg-accent/30 px-4 py-2 text-sm font-bold text-foreground hover:bg-accent/60 disabled:opacity-50"
    >
      <RefreshCw className={cn("size-4", refreshing && "animate-spin")} />
      {t("common.refresh")}
    </button>
  )
}

export function TabEmptyState({ icon: Icon, title, description, compact }: TabEmptyStateProps) {
  if (compact) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <Icon className="mb-3 size-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    )
  }
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Icon className="mb-3 size-10 text-muted-foreground" />
      <h3 className="font-heading text-lg font-bold text-foreground">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  )
}

export function StatCard({
  icon: Icon,
  label,
  value,
  color,
  className,
}: {
  icon: React.ElementType
  label: string
  value: number | string
  color?: string
  className?: string
}) {
  return (
    <div className={cn("glass rounded-xl p-4 space-y-1", className)}>
      <div className="flex items-center gap-2">
        <Icon className="size-4 text-primary" />
        <span className="text-sm font-medium text-foreground glass-text">{label}</span>
      </div>
      <span className={cn("text-2xl font-bold glass-text-strong", color ?? "text-foreground")}>{value}</span>
    </div>
  )
}

export function StatusBadge({
  status,
  colors,
  defaultColor = "bg-gray-500/15 text-gray-600",
  className,
}: {
  status: string
  colors?: Record<string, string>
  defaultColor?: string
  className?: string
}) {
  const color = colors?.[status] ?? defaultColor
  return (
    <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-medium glass-text", color, className)}>
      {status}
    </span>
  )
}

export function ProgressBar({
  percent,
  label,
  className,
}: {
  percent: number
  label?: string
  className?: string
}) {
  const ariaLabel = label ? `${label}: ${Math.round(percent)}%` : `${Math.round(percent)}%`
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)}
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel}
    >
      <div
        className={cn(
          "h-full rounded-full transition-all duration-500",
          percent > 90 ? "bg-destructive" : percent > 70 ? "bg-yellow-500" : "bg-primary",
        )}
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
    </div>
  )
}

export function ConfigItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-accent/20 px-4 py-3">
      <span className="text-sm text-muted-foreground glass-text">{label}</span>
      <span className="text-sm font-medium text-foreground glass-text">{value ?? "—"}</span>
    </div>
  )
}