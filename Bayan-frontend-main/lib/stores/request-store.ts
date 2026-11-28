'use client'

import { create } from 'zustand'
import type { BookRequest } from '@/lib/api/requests'

export interface RequestStore {
  requests: BookRequest[]
  total: number
  loading: boolean
  initialized: boolean
  error: string | null
  setRequests: (requests: BookRequest[], total: number) => void
  setLoading: (v: boolean) => void
  setInitialized: (v: boolean) => void
  setError: (e: string | null) => void
  addRequest: (request: BookRequest) => void
  removeRequest: (id: string) => void
}

export const useRequestStore = create<RequestStore>((set) => ({
  requests: [],
  total: 0,
  loading: true,
  initialized: false,
  error: null,

  setRequests: (requests, total) => set({ requests, total }),
  setLoading: (loading) => set({ loading }),
  setInitialized: (v) => set({ initialized: v }),
  setError: (error) => set({ error }),

  addRequest: (request) =>
    set((s) => ({ requests: [request, ...s.requests] })),

  removeRequest: (id) =>
    set((s) => ({ requests: s.requests.filter((r) => r.request_id !== id) })),
}))
