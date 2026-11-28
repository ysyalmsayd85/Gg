'use client'

import { create } from 'zustand'
import { gamificationApi, type GamificationFull, type CheckinResponse } from '@/lib/api/gamification'
import { loadDev } from '@/lib/utils/load-dev'
const mockData = loadDev<typeof import('@/lib/dev-fixtures/mock-data')>('mock-data')

export interface GamificationStore {
  data: GamificationFull | null
  loading: boolean
  error: string | null
  checkinLoading: boolean
  lastCheckinResult: CheckinResponse | null
  fetchData: () => Promise<void>
  checkin: () => Promise<CheckinResponse | null>
  reset: () => void
}

export const useGamificationStore = create<GamificationStore>((set, get) => ({
  data: null,
  loading: false,
  error: null,
  checkinLoading: false,
  lastCheckinResult: null,

  fetchData: async () => {
    if (get().loading) return
    set({ loading: true, error: null })
    try {
      const res = await gamificationApi.getState()
      set({ data: res.data, loading: false })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load gamification'
      if (mockData) {
        const fallbackData: GamificationFull = {
          state: {
            current_streak: 18,
            longest_streak: 25,
            total_points: 0,
            last_active_date: null,
          },
          achievements: mockData.achievements.map((a) => ({
            key: a.id,
            title: a.name,
            description: a.description,
            icon: a.icon,
            points: 0,
            earned: a.unlocked,
          })),
        }
        set({ data: fallbackData, error: message, loading: false })
        return
      }
      set({ data: null, error: message, loading: false })
    }
  },

  checkin: async () => {
    set({ checkinLoading: true, lastCheckinResult: null })
    try {
      const res = await gamificationApi.checkin()
      const result = res.data
      set((s) => ({
        checkinLoading: false,
        lastCheckinResult: result,
        data: s.data
          ? { ...s.data, state: result.state }
          : null,
      }))
      return result
    } catch (err) {
      set({
        checkinLoading: false,
        error: err instanceof Error ? err.message : 'Check-in failed',
      })
      return null
    }
  },

  reset: () => set({ data: null, loading: false, error: null, checkinLoading: false, lastCheckinResult: null }),
}))
