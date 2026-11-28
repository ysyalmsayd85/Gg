import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, fireEvent } from '@testing-library/react'

import { TelegramLoginButton, type TelegramWidgetUser } from '@/components/bayan/auth/telegram-login-button'

const mockUser: TelegramWidgetUser = {
  id: 123456789,
  first_name: 'Ahmed',
  last_name: 'Ali',
  username: 'ahmed_dev',
  photo_url: 'https://t.me/i/user.png',
  auth_date: 1700000000,
  hash: 'abc123def456',
}

describe('TelegramLoginButton', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    delete (window as unknown as Record<string, unknown>).onBayanTelegramAuth
  })

  it('injects the telegram widget script with bot config', () => {
    render(<TelegramLoginButton botUsername="bayan_bot" onAuth={vi.fn()} />)
    const script = document.querySelector('script[data-telegram-login]') as HTMLScriptElement | null
    expect(script).not.toBeNull()
    expect(script!.src).toContain('telegram.org/js/telegram-widget.js')
    expect(script!.getAttribute('data-telegram-login')).toBe('bayan_bot')
    expect(script!.getAttribute('data-onauth')).toBe('onBayanTelegramAuth(user)')
    expect(script!.getAttribute('data-request-access')).toBe('')
  })

  it('registers a global callback that maps the widget user to the login payload', () => {
    const onAuth = vi.fn()
    render(<TelegramLoginButton botUsername="bayan_bot" onAuth={onAuth} />)

    expect(typeof window.onBayanTelegramAuth).toBe('function')
    window.onBayanTelegramAuth!(mockUser)

    expect(onAuth).toHaveBeenCalledTimes(1)
    expect(onAuth).toHaveBeenCalledWith({
      auth_data: {
        id: '123456789',
        first_name: 'Ahmed',
        last_name: 'Ali',
        username: 'ahmed_dev',
        photo_url: 'https://t.me/i/user.png',
        auth_date: '1700000000',
        hash: 'abc123def456',
      },
    })
  })

  it('omits optional fields when absent', () => {
    const onAuth = vi.fn()
    render(<TelegramLoginButton botUsername="bayan_bot" onAuth={onAuth} />)

    window.onBayanTelegramAuth!({ id: '42', first_name: 'Sara', auth_date: 1, hash: 'h' })

    expect(onAuth).toHaveBeenCalledWith({
      auth_data: { id: '42', first_name: 'Sara', auth_date: '1', hash: 'h' },
    })
  })

  it('removes the script and global callback on unmount', () => {
    const { unmount } = render(<TelegramLoginButton botUsername="bayan_bot" onAuth={vi.fn()} />)
    expect(document.querySelector('script[data-telegram-login]')).not.toBeNull()
    unmount()
    expect(document.querySelector('script[data-telegram-login]')).toBeNull()
    expect(window.onBayanTelegramAuth).toBeUndefined()
  })

  it('keeps callback wired to latest handler across re-renders', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = render(<TelegramLoginButton botUsername="bayan_bot" onAuth={first} />)
    rerender(<TelegramLoginButton botUsername="bayan_bot" onAuth={second} />)

    window.onBayanTelegramAuth!(mockUser)
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('does not crash when clicked container receives events without script execution', () => {
    const onAuth = vi.fn()
    const { getByTestId } = render(<TelegramLoginButton botUsername="bayan_bot" onAuth={onAuth} />)
    fireEvent.click(getByTestId('telegram-login-widget'))
    expect(onAuth).not.toHaveBeenCalled()
  })
})
