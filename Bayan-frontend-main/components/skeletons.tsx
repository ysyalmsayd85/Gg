import { cn } from '@/lib/utils'

function Shimmer({ className }: { className?: string }) {
  return <div className={cn('shimmer rounded-md bg-muted/80 animate-pulse', className)} />
}

export function BookCardSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3">
      <Shimmer className="aspect-[3/4] w-full rounded-xl" />
      <Shimmer className="h-4 w-4/5" />
      <Shimmer className="h-3 w-2/3" />
      <div className="mt-1 flex items-center gap-2">
        <Shimmer className="h-5 w-14 rounded-full" />
        <Shimmer className="h-5 w-10 rounded-full" />
      </div>
    </div>
  )
}

export function BookGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, i) => (
        <BookCardSkeleton key={i} />
      ))}
    </div>
  )
}

export function BookDetailSkeleton() {
  return (
    <div className="flex flex-col gap-6 sm:flex-row">
      <Shimmer className="aspect-[3/4] w-full max-w-52 rounded-2xl" />
      <div className="flex flex-1 flex-col gap-4">
        <Shimmer className="h-7 w-3/4" />
        <Shimmer className="h-4 w-1/2" />
        <div className="flex gap-2">
          <Shimmer className="h-6 w-16 rounded-full" />
          <Shimmer className="h-6 w-16 rounded-full" />
        </div>
        <Shimmer className="h-24 w-full rounded-xl" />
      </div>
    </div>
  )
}
