import { describe, it, expect, vi, beforeEach } from 'vitest'
import { billingApi } from '@/lib/api/billing'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))

describe('billingApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getTiers calls GET /billing/tiers', async () => {
    const mockGet = vi.mocked(apiClient.get)
    const tiers = [
      { tier: 'FREE', max_books: 100, max_users: 1, api_rate_per_minute: 10, harvester_priority: 0 },
      { tier: 'BASIC', max_books: 1000, max_users: 5, api_rate_per_minute: 100, harvester_priority: 1 },
    ]
    mockGet.mockResolvedValue({ data: tiers })

    const result = await billingApi.getTiers()

    expect(mockGet).toHaveBeenCalledWith('/billing/tiers')
    expect(result).toHaveLength(2)
    expect(result[0].tier).toBe('FREE')
  })

  it('getCurrentPlan calls GET /billing/current', async () => {
    const mockGet = vi.mocked(apiClient.get)
    const plan = { tenant_id: 't1', tier: 'BASIC', limits: { tier: 'BASIC', max_books: 1000, max_users: 5, api_rate_per_minute: 100, harvester_priority: 1 } }
    mockGet.mockResolvedValue({ data: plan })

    const result = await billingApi.getCurrentPlan()

    expect(mockGet).toHaveBeenCalledWith('/billing/current')
    expect(result.tier).toBe('BASIC')
  })

  it('selectPlan calls POST /billing/select', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { tenant_id: 't1', tier: 'PRO' } })

    const result = await billingApi.selectPlan('PRO')

    expect(mockPost).toHaveBeenCalledWith('/billing/select', { tier: 'PRO' })
    expect(result.tenant_id).toBe('t1')
    expect(result.tier).toBe('PRO')
  })

  it('startCheckout posts tier and returns hosted session', async () => {
    const mockPost = vi.mocked(apiClient.post)
    const session = {
      session_id: 'cs_test_1',
      checkout_url: 'https://checkout.stripe.com/c/pay/cs_test_1',
      provider: 'stripe' as const,
      tier: 'pro',
      expires_at: '2026-08-21T13:00:00Z',
    }
    mockPost.mockResolvedValue({ data: session })

    const result = await billingApi.startCheckout('pro')

    expect(mockPost).toHaveBeenCalledWith('/billing/checkout', { tier: 'pro' })
    expect(result.checkout_url).toContain('checkout.stripe.com')
    expect(result.provider).toBe('stripe')
  })

  it('getBillingHistory returns invoices and renewal date', async () => {
    const mockGet = vi.mocked(apiClient.get)
    const history = {
      invoices: [
        {
          id: 'in_1234',
          number: 'INV-2026-0007',
          amount_due: 2900,
          currency: 'usd',
          status: 'paid' as const,
          created_at: '2026-08-01T12:30:00Z',
        },
      ],
      next_renewal: '2026-09-01T00:00:00Z',
    }
    mockGet.mockResolvedValue({ data: history })

    const result = await billingApi.getBillingHistory()

    expect(mockGet).toHaveBeenCalledWith('/billing/history')
    expect(result.invoices[0].amount_due).toBe(2900)
    expect(result.next_renewal).toBe('2026-09-01T00:00:00Z')
  })
})
