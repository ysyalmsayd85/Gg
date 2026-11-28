'use client'

import apiClient from './client'

export type Tier = {
  tier: string
  max_books: number
  max_users: number
  api_rate_per_minute: number
  harvester_priority: number
}

export type CurrentPlan = {
  tenant_id: string
  tier: string
  limits: Tier
}

export type CheckoutSession = {
  session_id: string
  checkout_url: string
  provider: 'stripe'
  tier: string
  expires_at?: string
}

export type InvoiceStatus = 'paid' | 'open' | 'failed' | 'void'

export type Invoice = {
  id: string
  number?: string
  amount_due: number
  currency: string
  status: InvoiceStatus
  period_start?: string
  period_end?: string
  created_at: string
  hosted_invoice_url?: string
  invoice_pdf?: string
}

export type BillingHistory = {
  invoices: Invoice[]
  next_renewal?: string | null
}

export const billingApi = {
  async getTiers(): Promise<Tier[]> {
    const response = await apiClient.get<Tier[]>('/billing/tiers')
    return response.data
  },

  async getCurrentPlan(): Promise<CurrentPlan> {
    const response = await apiClient.get<CurrentPlan>('/billing/current')
    return response.data
  },

  async selectPlan(tier: string): Promise<{ tenant_id: string; tier: string }> {
    const response = await apiClient.post<{ tenant_id: string; tier: string }>('/billing/select', { tier })
    return response.data
  },

  async startCheckout(tier: string): Promise<CheckoutSession> {
    const response = await apiClient.post<CheckoutSession>('/billing/checkout', { tier })
    return response.data
  },

  async getBillingHistory(): Promise<BillingHistory> {
    const response = await apiClient.get<BillingHistory>('/billing/history')
    return response.data
  },
}
