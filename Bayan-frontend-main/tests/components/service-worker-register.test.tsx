import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act, fireEvent } from '@testing-library/react'
import { ServiceWorkerRegister } from '@/components/service-worker-register'

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: mocks.toast,
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => ({ 'common.update_available': 'يتوفر تحديث', 'common.reload': 'إعادة تحميل' })[key] || key,
    direction: 'rtl' as const,
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const ORIGINAL_NODE_ENV = process.env.NODE_ENV
let originalSW: PropertyDescriptor | undefined

beforeEach(() => {
  mocks.toast.mockReset()
})

afterEach(() => {
  if (ORIGINAL_NODE_ENV === undefined) delete process.env.NODE_ENV
  else process.env.NODE_ENV = ORIGINAL_NODE_ENV
  if (originalSW) {
    Object.defineProperty(navigator, 'serviceWorker', originalSW)
  } else {
    Reflect.deleteProperty(navigator, 'serviceWorker')
  }
})

function installSWMock(overrides: {
  controller?: unknown
  registerResolves?: unknown
  registerRejects?: unknown
}) {
  const reg = overrides.registerResolves ?? {
    waiting: null,
    installing: null,
    addEventListener: vi.fn(),
  }
  const handlers: Record<string, (e: unknown) => void> = {}
  const register = overrides.registerRejects
    ? vi.fn().mockRejectedValue(overrides.registerRejects)
    : vi.fn().mockResolvedValue(reg)
  const serviceWorker = {
    controller: overrides.controller ?? null,
    register,
    addEventListener: vi.fn((type: string, cb: (e: unknown) => void) => {
      handlers[type] = cb
    }),
    removeEventListener: vi.fn(),
  }
  originalSW = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker')
  Object.defineProperty(navigator, 'serviceWorker', {
    value: serviceWorker,
    configurable: true,
    writable: true,
  })
  return { serviceWorker, reg, fireControllerChange: () => handlers.controllerchange?.({}) }
}

describe('ServiceWorkerRegister', () => {
  it('returns null and does not register outside production', () => {
    const { serviceWorker } = installSWMock({})
    const { container } = render(<ServiceWorkerRegister />)
    expect(container.innerHTML).toBe('')
    fireEvent(window, new Event('load'))
    expect(serviceWorker.register).not.toHaveBeenCalled()
  })

  it('registers /sw.js and pings a waiting worker to skip waiting (production)', async () => {
    process.env.NODE_ENV = 'production'
    const waitingPost = vi.fn()
    const reg = {
      waiting: { postMessage: waitingPost },
      installing: null,
      addEventListener: vi.fn(),
    }
    const { serviceWorker } = installSWMock({ registerResolves: reg })
    render(<ServiceWorkerRegister />)
    fireEvent(window, new Event('load'))
    await act(async () => {})
    expect(serviceWorker.register).toHaveBeenCalledWith('/sw.js')
    expect(waitingPost).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })

  it('posts SKIP_WAITING to an installing worker once it is installed and controlled (production)', async () => {
    process.env.NODE_ENV = 'production'
    const installingHandlers: Record<string, () => void> = {}
    const installingPost = vi.fn()
    const regHandlers: Record<string, () => void> = {}
    const reg = {
      waiting: null,
      installing: {
        state: 'installing',
        postMessage: installingPost,
        addEventListener: vi.fn((t: string, cb: () => void) => {
          installingHandlers[t] = cb
        }),
      },
      addEventListener: vi.fn((t: string, cb: () => void) => {
        regHandlers[t] = cb
      }),
    }
    installSWMock({ registerResolves: reg, controller: {} })
    render(<ServiceWorkerRegister />)
    fireEvent(window, new Event('load'))
    await act(async () => {})
    regHandlers.updatefound?.()
    reg.installing.state = 'installed'
    installingHandlers.statechange?.()
    expect(installingPost).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })

  it('shows an update toast on controllerchange only when a controller existed (production)', async () => {
    process.env.NODE_ENV = 'production'
    const { fireControllerChange } = installSWMock({ controller: { scriptURL: '/sw.js' } })
    render(<ServiceWorkerRegister />)
    fireEvent(window, new Event('load'))
    await act(async () => {})
    fireControllerChange()
    expect(mocks.toast).toHaveBeenCalledWith('يتوفر تحديث', expect.objectContaining({ action: expect.anything() }))
  })

  it('does not toast on the first-ever controllerchange (no prior controller)', async () => {
    process.env.NODE_ENV = 'production'
    const { fireControllerChange } = installSWMock({ controller: null })
    render(<ServiceWorkerRegister />)
    fireEvent(window, new Event('load'))
    await act(async () => {})
    fireControllerChange()
    expect(mocks.toast).not.toHaveBeenCalled()
  })

  it('degrades gracefully when registration rejects', async () => {
    process.env.NODE_ENV = 'production'
    const consoleDebug = vi.spyOn(console, 'debug').mockImplementation(() => {})
    installSWMock({ registerRejects: new Error('blocked') })
    render(<ServiceWorkerRegister />)
    fireEvent(window, new Event('load'))
    await act(async () => {})
    expect(consoleDebug).toHaveBeenCalled()
    consoleDebug.mockRestore()
  })

  it('does nothing when Service Worker API is unavailable', () => {
    process.env.NODE_ENV = 'production'
    const { container } = render(<ServiceWorkerRegister />)
    fireEvent(window, new Event('load'))
    expect(container.innerHTML).toBe('')
  })
})