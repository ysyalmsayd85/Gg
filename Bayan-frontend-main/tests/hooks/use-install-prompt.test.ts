import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useInstallPrompt } from '@/lib/hooks/use-install-prompt'

describe('useInstallPrompt', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns canInstall=false, isInstalled=false initially', () => {
    const { result } = renderHook(() => useInstallPrompt())
    expect(result.current.canInstall).toBe(false)
    expect(result.current.isInstalled).toBe(false)
  })

  it('registers event listeners on mount', () => {
    const addEventListener = vi.spyOn(window, 'addEventListener')
    renderHook(() => useInstallPrompt())
    expect(addEventListener).toHaveBeenCalledWith('beforeinstallprompt', expect.any(Function))
    expect(addEventListener).toHaveBeenCalledWith('appinstalled', expect.any(Function))
  })

  it('deregisters event listeners on unmount', () => {
    const removeEventListener = vi.spyOn(window, 'removeEventListener')
    const { unmount } = renderHook(() => useInstallPrompt())
    unmount()
    expect(removeEventListener).toHaveBeenCalledWith('beforeinstallprompt', expect.any(Function))
    expect(removeEventListener).toHaveBeenCalledWith('appinstalled', expect.any(Function))
  })

  it('sets canInstall on beforeinstallprompt event', () => {
    const savedHandlers: Record<string, EventListener> = {}
    vi.spyOn(window, 'addEventListener').mockImplementation(
      (event: string, handler: EventListener) => { savedHandlers[event] = handler },
    )
    const { result } = renderHook(() => useInstallPrompt())
    const mockEvent = { preventDefault: vi.fn() } as unknown as Event
    act(() => { savedHandlers['beforeinstallprompt']?.(mockEvent) })
    expect(result.current.canInstall).toBe(true)
    expect(mockEvent.preventDefault).toHaveBeenCalled()
  })

  it('sets isInstalled on appinstalled event and clears canInstall', () => {
    const savedHandlers: Record<string, EventListener> = {}
    vi.spyOn(window, 'addEventListener').mockImplementation(
      (event: string, handler: EventListener) => { savedHandlers[event] = handler },
    )
    const { result } = renderHook(() => useInstallPrompt())
    act(() => { savedHandlers['beforeinstallprompt']?.({ preventDefault: vi.fn() } as unknown as Event) })
    expect(result.current.canInstall).toBe(true)
    act(() => { savedHandlers['appinstalled']?.(new Event('appinstalled')) })
    expect(result.current.isInstalled).toBe(true)
    expect(result.current.canInstall).toBe(false)
  })

  it('detects standalone mode', () => {
    Object.defineProperty(window.navigator, 'standalone', { value: true, configurable: true })
    const { result } = renderHook(() => useInstallPrompt())
    expect(result.current.isInstalled).toBe(true)
    delete (window.navigator as any).standalone
  })

  it('install returns false when no deferred prompt', async () => {
    const { result } = renderHook(() => useInstallPrompt())
    const installed = await result.current.install()
    expect(installed).toBe(false)
  })

  it('install calls prompt and returns true when accepted', async () => {
    const savedHandlers: Record<string, EventListener> = {}
    vi.spyOn(window, 'addEventListener').mockImplementation(
      (event: string, handler: EventListener) => { savedHandlers[event] = handler },
    )
    const { result } = renderHook(() => useInstallPrompt())
    const prompt = vi.fn().mockResolvedValue(undefined)
    const userChoice = Promise.resolve({ outcome: 'accepted' })
    act(() => {
      savedHandlers['beforeinstallprompt']?.(({
        preventDefault: vi.fn(),
        prompt,
        userChoice,
      } as unknown) as Event)
    })
    const installed = await result.current.install()
    expect(installed).toBe(true)
    expect(prompt).toHaveBeenCalled()
  })

  it('install returns false when dismissed', async () => {
    const savedHandlers: Record<string, EventListener> = {}
    vi.spyOn(window, 'addEventListener').mockImplementation(
      (event: string, handler: EventListener) => { savedHandlers[event] = handler },
    )
    const { result } = renderHook(() => useInstallPrompt())
    const prompt = vi.fn().mockResolvedValue(undefined)
    const userChoice = Promise.resolve({ outcome: 'dismissed' })
    act(() => {
      savedHandlers['beforeinstallprompt']?.(({
        preventDefault: vi.fn(),
        prompt,
        userChoice,
      } as unknown) as Event)
    })
    const installed = await result.current.install()
    expect(installed).toBe(false)
  })

  it('tolerates localStorage error on install acceptance', async () => {
    vi.stubGlobal('localStorage', {
      setItem: vi.fn(() => { throw new Error('fail') }),
      getItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
    })
    const savedHandlers: Record<string, EventListener> = {}
    vi.spyOn(window, 'addEventListener').mockImplementation(
      (event: string, handler: EventListener) => { savedHandlers[event] = handler },
    )
    const { result } = renderHook(() => useInstallPrompt())
    const prompt = vi.fn().mockResolvedValue(undefined)
    const userChoice = Promise.resolve({ outcome: 'accepted' })
    act(() => {
      savedHandlers['beforeinstallprompt']?.(({
        preventDefault: vi.fn(),
        prompt,
        userChoice,
      } as unknown) as Event)
    })
    const installed = await result.current.install()
    expect(installed).toBe(true)
  })

  it('install clears deferred prompt and returns false on second call', async () => {
    const savedHandlers: Record<string, EventListener> = {}
    vi.spyOn(window, 'addEventListener').mockImplementation(
      (event: string, handler: EventListener) => { savedHandlers[event] = handler },
    )
    const { result } = renderHook(() => useInstallPrompt())
    const prompt = vi.fn().mockResolvedValue(undefined)
    const userChoice = Promise.resolve({ outcome: 'accepted' })
    act(() => {
      savedHandlers['beforeinstallprompt']?.(({
        preventDefault: vi.fn(),
        prompt,
        userChoice,
      } as unknown) as Event)
    })
    await act(async () => { await result.current.install() })
    await act(async () => {})
    const secondResult = await result.current.install()
    expect(secondResult).toBe(false)
  })
})
