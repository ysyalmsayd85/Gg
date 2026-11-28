import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, act } from '@testing-library/react'
import { AuthInit } from '@/components/auth-init'

const mocks = vi.hoisted(() => ({
  checkAuthState: vi.fn(),
  clearTokens: vi.fn(),
  setState: vi.fn(),
  push: vi.fn(),
}))

vi.mock('@/lib/stores/auth-store', () => ({
  useAuthStore: Object.assign(
    (sel: (s: any) => any) => sel({ checkAuthState: mocks.checkAuthState }),
    { setState: mocks.setState },
  ),
}))

vi.mock('@/lib/api/client', () => ({
  clearTokens: mocks.clearTokens,
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: mocks.push, replace: vi.fn(), refresh: vi.fn() }),
}))

beforeEach(() => {
  mocks.checkAuthState.mockReset()
  mocks.clearTokens.mockReset()
  mocks.setState.mockReset()
  mocks.push.mockReset()
})

describe('AuthInit', () => {
  it('calls checkAuthState exactly once on mount', () => {
    render(<AuthInit />)
    expect(mocks.checkAuthState).toHaveBeenCalledTimes(1)
  })

  it('does not re-run checkAuthState on re-render after first mount', () => {
    const { rerender } = render(<AuthInit />)
    rerender(<AuthInit />)
    rerender(<AuthInit />)
    expect(mocks.checkAuthState).toHaveBeenCalledTimes(1)
  })

  it('handles the auth:logout event by clearing tokens and routing to /auth', () => {
    render(<AuthInit />)
    act(() => {
      window.dispatchEvent(new Event('auth:logout'))
    })
    expect(mocks.clearTokens).toHaveBeenCalled()
    expect(mocks.setState).toHaveBeenCalledWith(
      expect.objectContaining({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
      }),
    )
    expect(mocks.push).toHaveBeenCalledWith('/auth')
  })

  it('removes the auth:logout listener on unmount', () => {
    const { unmount } = render(<AuthInit />)
    unmount()
    act(() => {
      window.dispatchEvent(new Event('auth:logout'))
    })
    expect(mocks.clearTokens).not.toHaveBeenCalled()
  })
})