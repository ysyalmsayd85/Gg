import { describe, it, expect, beforeEach } from 'vitest'
import { useUiStore } from '@/lib/stores/ui-store'

describe('ui-store', () => {
  beforeEach(() => {
    useUiStore.setState({
      sidebarOpen: false,
      activeSection: 'explore',
      modalStack: [],
      searchOpen: false,
    })
  })

  it('toggleSidebar flips sidebarOpen', () => {
    expect(useUiStore.getState().sidebarOpen).toBe(false)
    useUiStore.getState().toggleSidebar()
    expect(useUiStore.getState().sidebarOpen).toBe(true)
    useUiStore.getState().toggleSidebar()
    expect(useUiStore.getState().sidebarOpen).toBe(false)
  })

  it('setSidebarOpen sets explicitly', () => {
    useUiStore.getState().setSidebarOpen(true)
    expect(useUiStore.getState().sidebarOpen).toBe(true)
  })

  it('setActiveSection changes section', () => {
    useUiStore.getState().setActiveSection('library')
    expect(useUiStore.getState().activeSection).toBe('library')
  })

  it('openModal pushes to stack', () => {
    useUiStore.getState().openModal('settings', { userId: 1 })
    const stack = useUiStore.getState().modalStack
    expect(stack).toHaveLength(1)
    expect(stack[0].id).toBe('settings')
    expect(stack[0].data).toEqual({ userId: 1 })
  })

  it('closeModal pops from stack', () => {
    useUiStore.getState().openModal('a')
    useUiStore.getState().openModal('b')
    expect(useUiStore.getState().modalStack).toHaveLength(2)
    useUiStore.getState().closeModal()
    expect(useUiStore.getState().modalStack).toHaveLength(1)
    expect(useUiStore.getState().modalStack[0].id).toBe('a')
  })

  it('closeAllModals clears stack', () => {
    useUiStore.getState().openModal('a')
    useUiStore.getState().openModal('b')
    useUiStore.getState().closeAllModals()
    expect(useUiStore.getState().modalStack).toHaveLength(0)
  })

  it('setSearchOpen sets search state', () => {
    useUiStore.getState().setSearchOpen(true)
    expect(useUiStore.getState().searchOpen).toBe(true)
  })
})
