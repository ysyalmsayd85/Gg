'use client'

import { create } from 'zustand'

export type SidebarSection = 'explore' | 'library' | 'discover' | 'bayan' | 'profile' | 'requests'

interface ModalState {
  id: string
  data?: Record<string, unknown>
}

interface UiState {
  sidebarOpen: boolean
  activeSection: SidebarSection
  modalStack: ModalState[]
  searchOpen: boolean

  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  setActiveSection: (section: SidebarSection) => void
  openModal: (id: string, data?: Record<string, unknown>) => void
  closeModal: () => void
  closeAllModals: () => void
  setSearchOpen: (open: boolean) => void
}

export const useUiStore = create<UiState>((set) => ({
  sidebarOpen: false,
  activeSection: 'explore',
  modalStack: [],
  searchOpen: false,

  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setActiveSection: (section) => set({ activeSection: section }),
  openModal: (id, data) =>
    set((s) => ({ modalStack: [...s.modalStack, { id, data }] })),
  closeModal: () =>
    set((s) => ({ modalStack: s.modalStack.slice(0, -1) })),
  closeAllModals: () => set({ modalStack: [] }),
  setSearchOpen: (open) => set({ searchOpen: open }),
}))
