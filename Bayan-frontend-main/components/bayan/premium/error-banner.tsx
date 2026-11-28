'use client'

export function ErrorBanner({
  message,
  onRetry,
  onDismiss,
}: {
  message: string
  onRetry?: () => void
  onDismiss?: () => void
}) {
  return (
    <div className="flex items-center gap-3 border-b border-destructive/30 bg-destructive/5 px-4 py-2.5 text-sm text-destructive" role="alert">
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="rounded-lg bg-destructive/10 px-3 py-1 text-xs font-medium text-destructive hover:bg-destructive/20">
          Retry
        </button>
      )}
      {onDismiss && (
        <button onClick={onDismiss} className="rounded-lg px-2 py-1 text-xs text-destructive/60 hover:text-destructive">
          Dismiss
        </button>
      )}
    </div>
  )
}
