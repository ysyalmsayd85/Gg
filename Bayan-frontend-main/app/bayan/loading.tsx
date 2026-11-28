'use client'

import { Skeleton } from '@/components/ui/skeleton'

export default function BayanLoading() {
  return (
    <div className="mx-auto flex h-dvh max-w-2xl flex-col px-4">
      <div className="flex items-center gap-3 border-b py-4">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto py-6">
        <div className="flex justify-start">
          <div className="w-3/4 space-y-2">
            <Skeleton className="h-4 w-full rounded-lg" />
            <Skeleton className="h-4 w-4/5 rounded-lg" />
            <Skeleton className="h-4 w-2/3 rounded-lg" />
          </div>
        </div>
        <div className="flex justify-end">
          <div className="w-1/2 space-y-2">
            <Skeleton className="h-4 w-full rounded-lg" />
            <Skeleton className="h-4 w-3/4 rounded-lg" />
          </div>
        </div>
        <div className="flex justify-start">
          <div className="w-2/3 space-y-2">
            <Skeleton className="h-4 w-full rounded-lg" />
            <Skeleton className="h-4 w-3/5 rounded-lg" />
          </div>
        </div>
      </div>
      <div className="border-t p-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 flex-1 rounded-full" />
          <Skeleton className="size-10 rounded-full" />
        </div>
      </div>
    </div>
  )
}
