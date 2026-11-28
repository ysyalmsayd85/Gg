'use client'

import { useEffect, useCallback } from 'react'
import { useRequestStore } from '@/lib/stores/request-store'
import { requestsApi } from '@/lib/api/requests'

export function useRequests() {
  const requests = useRequestStore((s) => s.requests)
  const total = useRequestStore((s) => s.total)
  const loading = useRequestStore((s) => s.loading)
  const error = useRequestStore((s) => s.error)
  const initialized = useRequestStore((s) => s.initialized)
  const setRequests = useRequestStore((s) => s.setRequests)
  const setLoading = useRequestStore((s) => s.setLoading)
  const setInitialized = useRequestStore((s) => s.setInitialized)
  const setError = useRequestStore((s) => s.setError)
  const addRequest = useRequestStore((s) => s.addRequest)
  const removeRequest = useRequestStore((s) => s.removeRequest)

  useEffect(() => {
    if (initialized) return

    let cancelled = false

    async function load() {
      setLoading(true)
      try {
        const apiRequests = await requestsApi.getRequests()
        if (!cancelled) {
          setRequests(apiRequests.requests, apiRequests.total)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load requests')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
          setInitialized(true)
        }
      }
    }

    load()
    return () => { cancelled = true }
  }, [initialized, setRequests, setLoading, setInitialized, setError])

  const createRequest = useCallback(
    async (data: { title: string; author?: string; notes?: string; book_id?: number }) => {
      const result = await requestsApi.createRequest(data)
      addRequest(result)
      return result
    },
    [addRequest],
  )

  const cancelRequest = useCallback(
    async (id: string) => {
      await requestsApi.deleteRequest(id)
      removeRequest(id)
    },
    [removeRequest],
  )

  const retry = useCallback(() => {
    setError(null)
    setLoading(true)
    setInitialized(false)
  }, [setError, setLoading, setInitialized])

  return {
    requests,
    total,
    loading,
    error,
    createRequest,
    cancelRequest,
    retry,
  }
}
