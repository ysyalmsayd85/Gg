import { describe, it, expect, beforeEach } from 'vitest'
import { useRequestStore } from '@/lib/stores/request-store'

describe('request-store', () => {
  beforeEach(() => {
    useRequestStore.setState({
      requests: [],
      total: 0,
      loading: true,
      initialized: false,
      error: null,
    })
  })

  const makeRequest = (id: string) => ({
    request_id: id,
    title: `Book ${id}`,
    author: 'Author',
    status: 'pending' as const,
    is_new: true,
    created_at: new Date().toISOString(),
  })

  it('setRequests replaces requests and total', () => {
    const reqs = [makeRequest('1'), makeRequest('2')]
    useRequestStore.getState().setRequests(reqs, 2)

    const state = useRequestStore.getState()
    expect(state.requests).toHaveLength(2)
    expect(state.total).toBe(2)
  })

  it('setLoading updates loading flag', () => {
    useRequestStore.getState().setLoading(false)
    expect(useRequestStore.getState().loading).toBe(false)
  })

  it('setError updates error', () => {
    useRequestStore.getState().setError('Something went wrong')
    expect(useRequestStore.getState().error).toBe('Something went wrong')
  })

  it('addRequest prepends request', () => {
    useRequestStore.getState().addRequest(makeRequest('1'))
    useRequestStore.getState().addRequest(makeRequest('2'))

    const requests = useRequestStore.getState().requests
    expect(requests).toHaveLength(2)
    expect(requests[0].request_id).toBe('2')
  })

  it('removeRequest filters out by id', () => {
    useRequestStore.getState().addRequest(makeRequest('1'))
    useRequestStore.getState().addRequest(makeRequest('2'))
    expect(useRequestStore.getState().requests).toHaveLength(2)

    useRequestStore.getState().removeRequest('1')
    expect(useRequestStore.getState().requests).toHaveLength(1)
    expect(useRequestStore.getState().requests[0].request_id).toBe('2')
  })

  it('setInitialized marks initialized', () => {
    useRequestStore.getState().setInitialized(true)
    expect(useRequestStore.getState().initialized).toBe(true)
  })
})
