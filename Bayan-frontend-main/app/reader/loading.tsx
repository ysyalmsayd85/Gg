'use client'

import { Skeleton } from '@/components/ui/skeleton'

export default function ReaderLoading() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4">
      <div className="flex items-center justify-between border-b py-3">
        <Skeleton className="size-9 rounded-full" />
        <Skeleton className="h-5 w-32" />
        <Skeleton className="size-9 rounded-full" />
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto py-8">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-9/10" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-7/10" />
      </div>
      <div className="flex items-center justify-between border-t py-3">
        <Skeleton className="h-8 w-20 rounded-full" />
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-8 w-20 rounded-full" />
      </div>
    </div>
  )
}
