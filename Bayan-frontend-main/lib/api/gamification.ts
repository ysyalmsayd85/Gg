'use client'

import apiClient from './client'

export interface GamificationState {
  current_streak: number
  longest_streak: number
  total_points: number
  last_active_date: string | null
}

export interface Achievement {
  key: string
  title: string
  description: string
  icon: string | null
  points: number
  earned: boolean
}

export interface GamificationFull {
  state: GamificationState
  achievements: Achievement[]
}

export interface DailyCheckin {
  id: string
  checkin_date: string
  points_earned: number
  created_at: string | null
}

export interface CheckinResponse {
  state: GamificationState
  checkin: DailyCheckin
  new_achievements: string[]
}

export interface CheckinHistory {
  checkins: DailyCheckin[]
}

export const gamificationApi = {
  getState() {
    return apiClient.get<GamificationFull>('/users/me/gamification')
  },

  checkin() {
    return apiClient.post<CheckinResponse>('/users/me/gamification/checkin')
  },

  getCheckins(params?: { limit?: number; offset?: number }) {
    return apiClient.get<CheckinHistory>('/users/me/gamification/checkins', { params })
  },
}
