'use client'

import { Skeleton } from '@/components/ui/skeleton'

export default function VocabularyLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-4" aria-busy="true">
      <Skeleton className="h-7 w-40" />
      <div className="grid grid-cols-4 gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-11 w-full rounded-xl" />
      <Skeleton className="h-10 w-full rounded-xl" />
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}
