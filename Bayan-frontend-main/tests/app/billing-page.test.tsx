import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'

const navMocks = vi.hoisted(() => {
  const router = {
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }
  const language = {
    t: (key: string, params?: Record<string, any>) => {
      if (key === 'billing.plan_limits') return `Max users: ${params?.max_users}, Max books: ${params?.max_books}`
      if (key === 'billing.n_requests_per_min') return `${params?.count} requests/min`
      return key
    },
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }
  return {
    searchParams: new URLSearchParams(),
    router,
    language,
  }
})

vi.mock('next/navigation', () => ({
  useRouter: () => navMocks.router,
  useSearchParams: () => navMocks.searchParams,
  usePathname: () => '/billing',
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => navMocks.language,
}))

vi.mock('@/lib/stores/auth-store', () => ({
  useAuthStore: (selector: any) => selector({
    isAuthenticated: true,
    isInitialized: true,
    user: { id: '1', email: 'test@test.com' },
    logout: vi.fn(),
  }),
}))

vi.mock('@/lib/api/billing', () => ({
  billingApi: {
    getTiers: vi.fn(),
    getCurrentPlan: vi.fn(),
    selectPlan: vi.fn(),
    startCheckout: vi.fn(),
    getBillingHistory: vi.fn(),
  },
}))

import { default as BillingPage } from '@/app/billing/page.client'
import { billingApi } from '@/lib/api/billing'

const mockTiers = [
  { tier: 'FREE', name: 'Free', price: 0, features: ['100 books'] },
  { tier: 'BASIC', name: 'Basic', price: 9.99, features: ['1000 books'] },
  { tier: 'PRO', name: 'Pro', price: 29.99, features: ['10000 books'] },
  { tier: 'ENTERPRISE', name: 'Enterprise', price: 99.99, features: ['Unlimited books'] },
]

const mockPlan = { tier: 'BASIC', limits: { max_users: 5, max_books: 1000 } }

/**
 * Target a tier card by its heading rather than by button-label position: with a
 * current plan set, lower tiers are labelled "downgrade" and higher ones
 * "upgrade", so label order no longer identifies a tier.
 */
function planCard(tierLabelKey: string): HTMLElement {
  return screen.getByRole('heading', { name: tierLabelKey }).closest('.glass-strong')!
}

function planButton(tierLabelKey: string): HTMLElement {
  const heading = screen.getByRole('heading', { name: tierLabelKey })
  const card = heading.closest('.glass-strong')!
  return within(card as HTMLElement).getByRole('button')
}

describe('BillingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.resetAllMocks()
    navMocks.searchParams = new URLSearchParams()
  })

  it('shows loading state', () => {
    vi.mocked(billingApi.getTiers).mockReturnValue(new Promise(() => {}))
    vi.mocked(billingApi.getCurrentPlan).mockReturnValue(new Promise(() => {}))
    const { container } = render(<BillingPage />)
    expect(container.querySelector('.animate-spin')).toBeTruthy()
  })

  it('renders tiers after loading', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
    render(<BillingPage />)
    await waitFor(() => {
      expect(screen.getByText('billing.plans_title')).toBeTruthy()
    })
    expect(screen.getByText('billing.plans_subtitle')).toBeTruthy()
  })

  it('shows current plan badge on current tier card', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
    render(<BillingPage />)
    await waitFor(() => {
      expect(screen.getAllByText('billing.current_plan').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('shows error state when loading fails', async () => {
    vi.mocked(billingApi.getTiers).mockRejectedValue(new Error('API error'))
    vi.mocked(billingApi.getCurrentPlan).mockRejectedValue(new Error('API error'))
    render(<BillingPage />)
    await waitFor(() => {
      expect(screen.getByText('billing.load_error')).toBeTruthy()
    })
  })

  it('disables current plan button', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
    render(<BillingPage />)
    await waitFor(() => {
      const disabled = screen.getAllByRole('button').filter(b => (b as HTMLButtonElement).disabled)
      expect(disabled.length).toBeGreaterThanOrEqual(1)
    })
  })

  it('handles plan selection', async () => {
    vi.stubEnv('NEXT_PUBLIC_BILLING_ALLOW_DIRECT_SWITCH', 'true')
    try {
      vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
      vi.mocked(billingApi.getCurrentPlan)
        .mockResolvedValueOnce(mockPlan)
        .mockResolvedValue({ tier: 'PRO', limits: { max_users: 25, max_books: 10000 } })
      vi.mocked(billingApi.selectPlan).mockResolvedValue({ tenant_id: 't1', tier: 'PRO' })
      render(<BillingPage />)
      await waitFor(() => {
        expect(screen.getByText('billing.plans_title')).toBeTruthy()
      })
      // PRO is above the current BASIC tier, so it reads as an upgrade.
      fireEvent.click(planButton('billing.pro_label'))
      await waitFor(() => {
        expect(screen.getByText('billing.plan_updated')).toBeTruthy()
      })
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('shows plan limits for current plan', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
    render(<BillingPage />)
    await waitFor(() => {
      expect(screen.getByText(/Max users: 5/)).toBeTruthy()
    })
  })

  it('shows error on plan selection failure', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
    vi.mocked(billingApi.startCheckout).mockRejectedValue(new Error('Checkout failed'))
    render(<BillingPage />)
    await waitFor(() => {
      expect(screen.getByText('billing.plans_title')).toBeTruthy()
    })
    fireEvent.click(planButton('billing.pro_label')) // PRO: upgrade from BASIC
    await waitFor(() => {
      expect(screen.getByText('billing.checkout_error')).toBeTruthy()
    })
  })

  it('paid tier goes through checkout and redirects to hosted page', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
    vi.mocked(billingApi.startCheckout).mockResolvedValue({
      session_id: 'cs_test_1',
      checkout_url: 'https://checkout.stripe.com/c/pay/cs_test_1',
      provider: 'stripe',
      tier: 'PRO',
    })
    // jsdom cannot navigate to another document — stub window.location so the
    // redirect becomes a tracked no-op instead of aborting the run (Phase 4.1).
    const originalLocation = window.location
    const assignMock = vi.fn()
    Object.defineProperty(window, 'location', {
      value: { assign: assignMock },
      writable: true,
      configurable: true,
    })
    try {
      render(<BillingPage />)
      await waitFor(() => {
        expect(screen.getByText('billing.plans_title')).toBeTruthy()
      })
      fireEvent.click(planButton('billing.pro_label'))
      await waitFor(() => {
        expect(billingApi.startCheckout).toHaveBeenCalledWith('PRO')
      })
      expect(billingApi.selectPlan).not.toHaveBeenCalled()
      expect(screen.getByText('billing.checkout_redirecting')).toBeTruthy()
      expect(assignMock).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/cs_test_1')
    } finally {
      Object.defineProperty(window, 'location', { value: originalLocation, configurable: true })
    }
  })

  it('shows checkout error and keeps the current tier when the checkout endpoint fails (404)', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
    vi.mocked(billingApi.startCheckout).mockRejectedValue(new Error('404'))
    render(<BillingPage />)
    await waitFor(() => {
      expect(screen.getAllByText('billing.upgrade').length).toBeGreaterThan(0)
    })
    fireEvent.click(screen.getAllByText('billing.upgrade')[1]) // PRO
    expect(await screen.findByText('billing.checkout_error')).toBeTruthy()
    // No silent fallback: plan must not switch without payment
    expect(billingApi.selectPlan).not.toHaveBeenCalled()
    // Current tier is unchanged (still BASIC limits)
    expect(screen.getByText(/Max users: 5/)).toBeTruthy()
  })

  it('bypasses checkout only when NEXT_PUBLIC_BILLING_ALLOW_DIRECT_SWITCH=true', async () => {
    vi.stubEnv('NEXT_PUBLIC_BILLING_ALLOW_DIRECT_SWITCH', 'true')
    try {
      vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
      vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
      vi.mocked(billingApi.selectPlan).mockResolvedValue({ tenant_id: 't1', tier: 'PRO' })
      render(<BillingPage />)
      await waitFor(() => {
        expect(screen.getByText('billing.plans_title')).toBeTruthy()
      })
      fireEvent.click(planButton('billing.pro_label'))
      await waitFor(() => {
        expect(billingApi.selectPlan).toHaveBeenCalledWith('PRO')
      })
      expect(await screen.findByText('billing.plan_updated')).toBeTruthy()
      expect(billingApi.startCheckout).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('free tier switches directly without checkout', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
    vi.mocked(billingApi.selectPlan).mockResolvedValue({ tenant_id: 't1', tier: 'FREE' })
    render(<BillingPage />)
    await waitFor(() => {
      expect(screen.getAllByText('billing.upgrade').length).toBeGreaterThan(0)
    })
    // FREE is below the current BASIC tier, so it reads as a downgrade.
    fireEvent.click(planButton('billing.free_label'))
    // Confirm the downgrade dialog
    await waitFor(() => {
      expect(screen.getByText('billing.downgrade_confirm_title')).toBeTruthy()
    })
    fireEvent.click(screen.getByText('billing.downgrade_confirm_action'))
    await waitFor(() => {
      expect(billingApi.selectPlan).toHaveBeenCalledWith('FREE')
    })
    expect(billingApi.startCheckout).not.toHaveBeenCalled()
  })

  it('shows success banner and refreshes plan after ?checkout=success', async () => {
    navMocks.searchParams = new URLSearchParams('?checkout=success')
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
    render(<BillingPage />)
    expect(await screen.findByText('billing.checkout_success')).toBeTruthy()
    await waitFor(() => {
      expect(vi.mocked(billingApi.getCurrentPlan).mock.calls.length).toBeGreaterThanOrEqual(2)
    })
  })

  it('shows cancelled banner without refreshing the plan for ?checkout=cancelled', async () => {
    navMocks.searchParams = new URLSearchParams('?checkout=cancelled')
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
    render(<BillingPage />)
    expect(await screen.findByText('billing.checkout_cancelled')).toBeTruthy()
    expect(vi.mocked(billingApi.getCurrentPlan).mock.calls.length).toBe(1)
  })

  it('history tab renders invoices with renewal date', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
    vi.mocked(billingApi.getBillingHistory).mockResolvedValue({
      invoices: [
        {
          id: 'in_1234',
          number: 'INV-2026-0007',
          amount_due: 2900,
          currency: 'usd',
          status: 'paid',
          created_at: '2026-08-01T12:30:00Z',
          hosted_invoice_url: 'https://invoice.stripe.com/i/acct_1/in_1234',
        },
      ],
      next_renewal: '2026-09-01T00:00:00Z',
    })
    render(<BillingPage />)
    await waitFor(() => {
      expect(screen.getByText('billing.plans_title')).toBeTruthy()
    })
    expect(billingApi.getBillingHistory).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('tab', { name: 'billing.tab_history' }))
    const rows = await screen.findAllByTestId('invoice-row')
    expect(rows).toHaveLength(1)
    expect(screen.getByText('INV-2026-0007')).toBeTruthy()
    expect(screen.getByText('billing.status_paid')).toBeTruthy()
    expect(screen.getByText('billing.next_renewal')).toBeTruthy()
    const link = screen.getByText('billing.invoice_view').closest('a') as HTMLAnchorElement
    expect(link.href).toBe('https://invoice.stripe.com/i/acct_1/in_1234')
  })

  it('history tab shows empty state when there are no invoices', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
    vi.mocked(billingApi.getBillingHistory).mockResolvedValue({ invoices: [], next_renewal: null })
    render(<BillingPage />)
    await waitFor(() => {
      expect(screen.getByText('billing.plans_title')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('tab', { name: 'billing.tab_history' }))
    expect(await screen.findByTestId('history-empty')).toBeTruthy()
  })

  it('history tab surfaces an error when the endpoint fails (no unavailable fallback)', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
    vi.mocked(billingApi.getBillingHistory).mockRejectedValue(new Error('404'))
    render(<BillingPage />)
    await waitFor(() => {
      expect(screen.getByText('billing.plans_title')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('tab', { name: 'billing.tab_history' }))
    expect(await screen.findByTestId('history-error')).toBeTruthy()
    expect(screen.getByText('billing.load_error')).toBeTruthy()
    expect(screen.queryByTestId('history-unavailable')).toBeNull()
  })

  it('renders disabled notice when the BILLING flag is off', async () => {
    vi.resetModules()
    vi.stubEnv('NEXT_PUBLIC_FEATURE_BILLING', 'false')
    try {
      const { default: FlaggedBillingPage } = await import('@/app/billing/page.client')
      render(<FlaggedBillingPage />)
      expect(screen.getByText('common.feature_disabled')).toBeTruthy()
    } finally {
      vi.unstubAllEnvs()
    }
  })
  // A11y: the checkout result and any failure arrive after the page has settled,
  // so they are only useful to a screen-reader user if they are announced.
  describe('live regions', () => {
    it('announces the checkout success banner politely', async () => {
      navMocks.searchParams = new URLSearchParams('?checkout=success')
      vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
      vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
      render(<BillingPage />)

      const banner = (await screen.findByText('billing.checkout_success')).closest('[role]')
      expect(banner).toBeTruthy()
      expect(banner!.getAttribute('role')).toBe('status')
      expect(banner!.getAttribute('aria-live')).toBe('polite')
    })

    it('announces the checkout cancellation politely', async () => {
      navMocks.searchParams = new URLSearchParams('?checkout=cancelled')
      vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
      vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
      render(<BillingPage />)

      const banner = (await screen.findByText('billing.checkout_cancelled')).closest('[role]')
      expect(banner!.getAttribute('aria-live')).toBe('polite')
    })

    it('announces a checkout failure assertively', async () => {
      navMocks.searchParams = new URLSearchParams()
      vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
      vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
      vi.mocked(billingApi.startCheckout).mockRejectedValue(new Error('gateway down'))
      render(<BillingPage />)

      await waitFor(() => {
        expect(screen.getByText('billing.plans_title')).toBeTruthy()
      })
      fireEvent.click(planButton('billing.pro_label'))
      await screen.findByText('billing.checkout_error')
      const alert = screen.getAllByRole('alert').find((el) =>
        el.textContent?.includes('billing.checkout_error'),
      )
      expect(alert).toBeTruthy()
      expect(alert!.getAttribute('aria-live')).toBe('assertive')
    })

    it('announces a billing-history load failure', async () => {
      navMocks.searchParams = new URLSearchParams()
      vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
      vi.mocked(billingApi.getCurrentPlan).mockResolvedValue(mockPlan)
      vi.mocked(billingApi.getBillingHistory).mockRejectedValue(new Error('500'))
      render(<BillingPage />)
      await waitFor(() => {
        expect(screen.getByText('billing.plans_title')).toBeTruthy()
      })
      fireEvent.click(screen.getByRole('tab', { name: 'billing.tab_history' }))
      await waitFor(() => {
        expect(screen.getByTestId('history-error')).toBeTruthy()
      })
      expect(screen.getByTestId('history-error').getAttribute('role')).toBe('alert')
    })
  })

  // The destructive "confirm downgrade" action is the one control on the page
  // that can end a paid subscription, so it must never be the default action.
  it('requires confirmation before a downgrade', async () => {
    navMocks.searchParams = new URLSearchParams()
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue({ tier: 'PRO', limits: mockPlan.limits })
    render(<BillingPage />)

    await waitFor(() => {
      expect(screen.getByText('billing.plans_title')).toBeTruthy()
    })
    // Choosing a lower tier opens a dialog; nothing is sent yet.
    // PRO is current, so FREE and BASIC are labelled as downgrades.
    expect(screen.getAllByText('billing.downgrade').length).toBe(2)
    fireEvent.click(screen.getAllByText('billing.downgrade')[0])
    const confirm = await screen.findByRole('button', { name: 'billing.downgrade_confirm_action' })
    expect(confirm).toBeTruthy()
    expect(billingApi.selectPlan).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'common.cancel' }))
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'billing.downgrade_confirm_action' })).toBeNull()
    })
    expect(billingApi.selectPlan).not.toHaveBeenCalled()
  })

  // Regression: every non-current tier was labelled "Upgrade", including the
  // ones that can only reduce the plan.
  it('labels tiers below the current plan as a downgrade, not an upgrade', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue({ tier: 'PRO', limits: mockPlan.limits })
    render(<BillingPage />)
    await waitFor(() => {
      expect(screen.getByText('billing.plans_title')).toBeTruthy()
    })

    expect(planCard('billing.free_label').textContent).toContain('billing.downgrade')
    expect(planCard('billing.basic_label').textContent).toContain('billing.downgrade')
    // Higher tiers are still upgrades.
    expect(planCard('billing.enterprise_label').textContent).toContain('billing.upgrade')
    // The current tier is neither.
    expect(planCard('billing.pro_label').textContent).toContain('billing.current_plan')
  })

  it('labels higher tiers as an upgrade when the current plan is the entry tier', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue(mockTiers)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue({ tier: 'FREE', limits: mockPlan.limits })
    render(<BillingPage />)
    await waitFor(() => {
      expect(screen.getByText('billing.plans_title')).toBeTruthy()
    })
    expect(screen.queryByText('billing.downgrade')).toBeNull()
    expect(screen.getAllByText('billing.upgrade').length).toBe(3)
  })

})

describe('billing plan cards advertise server rate limits', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    navMocks.searchParams = new URLSearchParams()
  })

  it('renders the api_rate_per_minute reported by GET /billing/tiers', async () => {
    vi.mocked(billingApi.getTiers).mockResolvedValue([
      { tier: 'FREE', max_books: 100, max_users: 1, api_rate_per_minute: 30, harvester_priority: 0 },
      { tier: 'BASIC', max_books: 1000, max_users: 5, api_rate_per_minute: 100, harvester_priority: 1 },
    ] as any)
    vi.mocked(billingApi.getCurrentPlan).mockResolvedValue({ tier: 'FREE', limits: {} } as any)
    vi.mocked(billingApi.getBillingHistory).mockResolvedValue({ invoices: [] } as any)

    render(<BillingPage />)

    // FREE is 30/min server-side, not the previously hardcoded 10/min.
    await waitFor(() => expect(screen.getAllByText('30 requests/min').length).toBeGreaterThan(0))
    expect(screen.getAllByText('100 requests/min').length).toBeGreaterThan(0)
    expect(screen.queryByText('10 requests/min')).not.toBeInTheDocument()
  })
})
