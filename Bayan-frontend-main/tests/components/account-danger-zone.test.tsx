import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

import { AccountDangerZone } from '@/components/profile/settings/account-danger-zone'

describe('AccountDangerZone', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders nothing when show is false', () => {
    render(<AccountDangerZone show={false} />)
    expect(screen.queryByText('settings.delete_account')).toBeNull()
    expect(screen.queryByText('settings.final_confirm')).toBeNull()
  })

  it('shows warning step when show becomes true', () => {
    const { rerender } = render(<AccountDangerZone show={false} />)
    rerender(<AccountDangerZone show />)
    expect(screen.getByText('settings.delete_account')).toBeTruthy()
    expect(screen.getByText('settings.delete_warning')).toBeTruthy()
    expect(screen.getByText('settings.proceed_delete')).toBeTruthy()
  })

  it('renders warning step immediately when mounted with show', () => {
    render(<AccountDangerZone show />)
    expect(screen.getByText('settings.delete_account')).toBeTruthy()
  })

  it('proceed moves to final confirmation step', () => {
    render(<AccountDangerZone show />)
    fireEvent.click(screen.getByText('settings.proceed_delete'))
    expect(screen.getByText('settings.final_confirm')).toBeTruthy()
    expect(screen.getByText('settings.final_confirm_hint')).toBeTruthy()
    expect(screen.queryByText('settings.delete_warning')).toBeNull()
  })

  it('cancel closes dialog and calls onClose', () => {
    const onClose = vi.fn()
    render(<AccountDangerZone show onClose={onClose} />)
    fireEvent.click(screen.getByText('settings.cancel'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('settings.delete_account')).toBeNull()
  })

  it('undo on final step closes dialog and calls onClose', () => {
    const onClose = vi.fn()
    render(<AccountDangerZone show onClose={onClose} />)
    fireEvent.click(screen.getByText('settings.proceed_delete'))
    fireEvent.click(screen.getByText('settings.undo'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('settings.final_confirm')).toBeNull()
  })

  it('confirm delete is disabled until a password is entered', () => {
    render(<AccountDangerZone show onDeleteAccount={vi.fn()} />)
    fireEvent.click(screen.getByText('settings.proceed_delete'))
    const confirmBtn = screen.getByText('settings.confirm_delete')
    expect(confirmBtn).toHaveProperty('disabled', true)
    const input = screen.getByLabelText('auth.password')
    fireEvent.change(input, { target: { value: 's3cret' } })
    expect(screen.getByText('settings.confirm_delete')).toHaveProperty('disabled', false)
  })

  it('confirm delete calls onDeleteAccount with password, shows success, then closes', async () => {
    const onDeleteAccount = vi.fn().mockResolvedValue(undefined)
    const onClose = vi.fn()
    render(<AccountDangerZone show onDeleteAccount={onDeleteAccount} onClose={onClose} />)
    fireEvent.click(screen.getByText('settings.proceed_delete'))
    fireEvent.change(screen.getByLabelText('auth.password'), { target: { value: 's3cret' } })
    fireEvent.click(screen.getByText('settings.confirm_delete'))
    await waitFor(() => expect(onDeleteAccount).toHaveBeenCalledWith('s3cret'))
    await waitFor(() => expect(screen.getByText('settings.delete_success')).toBeTruthy())
    expect(onClose).not.toHaveBeenCalled()
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1), { timeout: 3000 })
    expect(screen.queryByText('settings.final_confirm')).toBeNull()
  })

  it('shows error state without closing when onDeleteAccount rejects', async () => {
    const onDeleteAccount = vi.fn().mockRejectedValue(new Error('boom'))
    const onClose = vi.fn()
    render(<AccountDangerZone show onDeleteAccount={onDeleteAccount} onClose={onClose} />)
    fireEvent.click(screen.getByText('settings.proceed_delete'))
    fireEvent.change(screen.getByLabelText('auth.password'), { target: { value: 's3cret' } })
    fireEvent.click(screen.getByText('settings.confirm_delete'))
    await waitFor(() => expect(screen.getByText('boom')).toBeTruthy())
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByText('settings.final_confirm')).toBeTruthy()
  })
})
