import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'ltr', language: 'en', changeLanguage: vi.fn(), isReady: true }),
}))

const mockGet2faStatus = vi.fn()
vi.mock('@/lib/api/account', () => ({
  accountApi: {
    get2faStatus: (...args: any[]) => mockGet2faStatus(...args),
    setup2fa: vi.fn(),
    verify2fa: vi.fn(),
    disable2fa: vi.fn(),
  },
}))

vi.mock('@/components/profile/settings/shared', async () => {
  const React = await import('react')
  return {
    Modal: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
      open ? <div role="dialog">{children}</div> : null,
  }
})

vi.mock('qrcode.react', () => ({
  QRCodeSVG: () => <div data-testid="qr" />,
}))

import { TwoFactorModal } from '@/components/profile/settings/two-factor-modal'

const baseProps = {
  open: true,
  onClose: vi.fn(),
  showToast: vi.fn(),
  showError: vi.fn(),
}

describe('TwoFactorModal authoritative status (1.3)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows the disable view when the server reports enrolled', async () => {
    mockGet2faStatus.mockResolvedValue({ data: { enabled: true } })
    render(<TwoFactorModal {...baseProps} />)
    await waitFor(() => {
      expect(screen.getByText('settings.disable_2fa')).toBeTruthy()
    })
    expect(screen.queryByText('settings.setup_2fa')).toBeNull()
  })

  it('shows the setup view when the server reports not enrolled', async () => {
    mockGet2faStatus.mockResolvedValue({ data: { enabled: false } })
    render(<TwoFactorModal {...baseProps} />)
    await waitFor(() => {
      expect(screen.getByText('settings.setup_2fa')).toBeTruthy()
    })
    expect(screen.queryByText('settings.disable_2fa')).toBeNull()
  })

  it('shows an error (not a wrongly-derived view) when the status fetch fails', async () => {
    mockGet2faStatus.mockRejectedValue(new Error('network'))
    render(<TwoFactorModal {...baseProps} />)
    await waitFor(() => {
      expect(screen.getByText('settings.load_error')).toBeTruthy()
    })
    expect(screen.queryByText('settings.setup_2fa')).toBeNull()
    expect(screen.queryByText('settings.disable_2fa')).toBeNull()
  })

  it('recovers to the correct view after retrying a failed status fetch', async () => {
    mockGet2faStatus.mockRejectedValueOnce(new Error('network'))
    render(<TwoFactorModal {...baseProps} />)
    await waitFor(() => {
      expect(screen.getByText('settings.load_error')).toBeTruthy()
    })
    mockGet2faStatus.mockResolvedValueOnce({ data: { enabled: true } })
    fireEvent.click(screen.getByText('common.retry'))
    await waitFor(() => {
      expect(screen.getByText('settings.disable_2fa')).toBeTruthy()
    })
  })

  it('renders a neutral loading state (not an assumed view) while the status is null/unknown', async () => {
    // D6: get2faStatus may return null (or stay pending) — the modal must NOT
    // assume enrolled/not-enrolled before the server answers. A pending fetch
    // keeps twoFactorEnabled === null: spinner only, no setup/disable control.
    mockGet2faStatus.mockImplementation(() => new Promise(() => {}))
    render(<TwoFactorModal {...baseProps} />)
    await waitFor(() => {
      expect(document.querySelector('.animate-spin')).toBeTruthy()
    })
    expect(screen.queryByText('settings.setup_2fa')).toBeNull()
    expect(screen.queryByText('settings.disable_2fa')).toBeNull()
    expect(screen.queryByText('settings.load_error')).toBeNull()
  })
})
