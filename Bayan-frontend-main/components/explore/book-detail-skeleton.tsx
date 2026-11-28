import { cn } from '@/lib/utils'

function Shimmer({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg bg-muted',
        'before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.6s_infinite]',
        'before:bg-gradient-to-r before:from-transparent before:via-card/70 before:to-transparent',
        className,
      )}
    />
  )
}

export function BookDetailSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="relative h-72 w-full bg-accent/50 sm:h-80">
        <div className="absolute inset-x-0 bottom-0 flex justify-center pb-6">
          <Shimmer className="h-44 w-32 rounded-2xl" />
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6">
        <div className="flex flex-col items-center gap-3">
          <Shimmer className="h-7 w-2/3" />
          <Shimmer className="h-4 w-1/3" />
          <Shimmer className="h-4 w-40" />
        </div>

        {/* Badges */}
        <div className="flex justify-center gap-3">
          <Shimmer className="h-9 w-24 rounded-full" />
          <Shimmer className="h-9 w-24 rounded-full" />
          <Shimmer className="h-9 w-24 rounded-full" />
        </div>

        {/* Actions */}
        <div className="flex gap-2.5">
          <Shimmer className="h-12 flex-[2] rounded-xl" />
          <Shimmer className="h-12 flex-1 rounded-xl" />
          <Shimmer className="h-12 flex-1 rounded-xl" />
        </div>

        {/* Description */}
        <div className="flex flex-col gap-2.5">
          <Shimmer className="h-4 w-full" />
          <Shimmer className="h-4 w-full" />
          <Shimmer className="h-4 w-11/12" />
          <Shimmer className="h-4 w-3/4" />
        </div>

        {/* Carousels */}
        {[0, 1].map((row) => (
          <div key={row} className="flex flex-col gap-3">
            <Shimmer className="h-6 w-40" />
            <div className="flex gap-4 overflow-hidden">
              {[0, 1, 2, 3].map((i) => (
                <Shimmer key={i} className="h-64 w-40 shrink-0 rounded-2xl" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
