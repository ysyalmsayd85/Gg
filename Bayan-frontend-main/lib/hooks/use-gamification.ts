'use client'

import { useEffect, useCallback } from 'react'
import { useGamificationStore } from '@/lib/stores/gamification-store'

export function useGamification() {
  const data = useGamificationStore((s) => s.data)
  const loading = useGamificationStore((s) => s.loading)
  const error = useGamificationStore((s) => s.error)
  const checkinLoading = useGamificationStore((s) => s.checkinLoading)
  const lastCheckinResult = useGamificationStore((s) => s.lastCheckinResult)

  useEffect(() => {
    if (!data && !loading && !error) {
      useGamificationStore.getState().fetchData()
    }
  }, [data, loading, error])

  const doCheckin = useCallback(async () => {
    return await useGamificationStore.getState().checkin()
  }, [])

  return {
    state: data?.state ?? null,
    achievements: data?.achievements ?? [],
    loading,
    error,
    checkinLoading,
    lastCheckinResult,
    checkin: doCheckin,
    refresh: () => useGamificationStore.getState().fetchData(),
    reset: () => useGamificationStore.getState().reset(),
  }
}
