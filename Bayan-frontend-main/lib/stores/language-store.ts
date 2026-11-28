'use client'

import { create } from 'zustand'
import { STORAGE_KEYS } from '@/lib/api/constants'

export const SUPPORTED_LANGUAGES = [
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'zh', label: '中文', dir: 'ltr' },
  { code: 'hi', label: 'हिन्दी', dir: 'ltr' },
  { code: 'es', label: 'Español', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'bn', label: 'বাংলা', dir: 'ltr' },
  { code: 'ru', label: 'Русский', dir: 'ltr' },
  { code: 'pt', label: 'Português', dir: 'ltr' },
  { code: 'ur', label: 'اردو', dir: 'rtl' },
] as const

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code']

let _initialized = false

function getInitialLanguage(): LanguageCode {
  if (typeof window === 'undefined') return 'ar'
  try {
    // Cookie first: it is the same source the server rendered from (layout.tsx
    // and middleware.ts), so hydration stays consistent. setLanguage() keeps it
    // in sync with localStorage.
    const fromCookie = document.cookie.match(/(?:^|;\s*)bayan_language=([^;]*)/)?.[1]
    if (fromCookie && SUPPORTED_LANGUAGES.some((l) => l.code === fromCookie)) {
      return fromCookie as LanguageCode
    }
    const stored = localStorage.getItem(STORAGE_KEYS.LANGUAGE)
    if (stored && SUPPORTED_LANGUAGES.some((l) => l.code === stored)) {
      return stored as LanguageCode
    }
    // Accept-Language detection for anonymous first visits without a cookie.
    const nav = (navigator.language || '').toLowerCase().split('-')[0] as LanguageCode
    if (SUPPORTED_LANGUAGES.some((l) => l.code === nav)) {
      return nav
    }
  } catch {
    // storage unavailable
  }
  return 'ar'
}

interface LanguageState {
  language: LanguageCode
  direction: 'rtl' | 'ltr'
  initialize: () => void
  setLanguage: (code: LanguageCode) => void
}

export const useLanguageStore = create<LanguageState>((set, get) => {
  const initial = getInitialLanguage()
  const dir = initial === 'ar' || initial === 'ur' ? 'rtl' : 'ltr'
  return {
    language: initial,
    direction: dir,

    initialize: () => {
      if (_initialized) return
      _initialized = true
      const current = getInitialLanguage()
      const currentDir = current === 'ar' || current === 'ur' ? 'rtl' : 'ltr'
      const { language } = get()
      if (language !== current) {
        set({ language: current, direction: currentDir })
      }
      // T5.2: Ensure cookie is in sync with localStorage on first load
      if (typeof document !== 'undefined') {
        const match = document.cookie.match(/(?:^|;\s*)bayan_language=([^;]*)/)
        if (match?.[1] !== current) {
          document.cookie = `bayan_language=${current};path=/;max-age=${60 * 60 * 24 * 365};SameSite=Lax`
        }
      }
    },

    setLanguage: (code) => {
      const lang = SUPPORTED_LANGUAGES.find((l) => l.code === code)
      const newDir = lang?.dir || 'ltr'
      try {
        localStorage.setItem(STORAGE_KEYS.LANGUAGE, code)
      } catch {
        // storage unavailable
      }

      // T5.2: Write cookie so SSR layout.tsx reads the correct lang/dir
      // on next server render. Keeps localStorage + cookie in sync.
      if (typeof document !== 'undefined') {
        document.cookie = `bayan_language=${code};path=/;max-age=${60 * 60 * 24 * 365};SameSite=Lax`
        document.documentElement.lang = code
        document.documentElement.dir = newDir
      }

      set({ language: code, direction: newDir })
    },
  }
})
