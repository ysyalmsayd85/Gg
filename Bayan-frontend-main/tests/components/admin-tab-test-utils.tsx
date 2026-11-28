import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import type { ComponentType } from 'react'

export interface TabTestConfig {
  name: string
  Component: ComponentType<any>
  props?: Record<string, any>
  mockResolved: () => void
  mockPending: () => void
  mockRejected: () => void
  assertLoaded: () => Promise<void>
  errorKey: string
  extraTests?: (() => void)[]
}

export function createTabTest(config: TabTestConfig) {
  const {
    name,
    Component,
    props = {},
    mockResolved,
    mockPending,
    mockRejected,
    assertLoaded,
    errorKey,
    extraTests,
  } = config

  describe(name, () => {
    beforeEach(() => {
      vi.clearAllMocks()
    })

    it('shows loading state initially', () => {
      mockPending()
      render(<Component {...props} />)
      expect(screen.getByText('common.loading')).toBeInTheDocument()
    })

    it('renders data after loading', async () => {
      mockResolved()
      render(<Component {...props} />)
      await assertLoaded()
    })

    it('shows error toast when API fails', async () => {
      const { toast } = await import('sonner')
      mockRejected()
      render(<Component {...props} />)
      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(errorKey)
      })
    })

    if (extraTests) {
      extraTests.forEach((fn) => fn())
    }
  })
}
