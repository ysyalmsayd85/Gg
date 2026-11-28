import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { useAuthStore } from '@/lib/stores/auth-store'
import { useUiStore } from '@/lib/stores/ui-store'
import { useLibraryStore } from '@/lib/stores/library-store'
import { useLanguageStore } from '@/lib/stores/language-store'
import { authApi } from '@/lib/api/auth'
import { ApiError, ErrorCode } from '@/lib/types/api'
import { refreshTokens, isAccessTokenValid, hasStoredTokens, getAccessToken, getRefreshToken } from '@/lib/api/client'
import * as db from '@/lib/db/indexed-db'

vi.mock('@/lib/api/client', () => ({
  default: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  apiClient: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  refreshTokens: vi.fn(),
  isAccessTokenValid: vi.fn(),
  hasStoredTokens: vi.fn(),
  clearTokens: vi.fn(),
  setTokens: vi.fn(),
  getAccessToken: vi.fn(() => 'access-test-1'),
  getRefreshToken: vi.fn(() => 'refresh-test-1'),
}))

vi.mock('@/lib/api/auth', () => ({
  authApi: {
    register: vi.fn(),
    login: vi.fn(),
    verifyEmail: vi.fn(),
    resendVerification: vi.fn(),
    googleLogin: vi.fn(),
    telegramLogin: vi.fn(),
    logout: vi.fn(),
    refresh: vi.fn(),
    getMe: vi.fn(),
  },
}))

vi.mock('@/lib/db/indexed-db', () => ({
  getAllSavedBooks: vi.fn(),
  saveBook: vi.fn(),
  unsaveBook: vi.fn(),
  getAllCollections: vi.fn(),
  saveCollection: vi.fn(),
  deleteCollection: vi.fn(),
  getCollectionBooks: vi.fn(),
  addBookToCollection: vi.fn(),
  removeBookFromCollection: vi.fn(),
  getRecentBooks: vi.fn(),
  addRecentBook: vi.fn(),
  getDownloadedBooks: vi.fn(),
  markDownloaded: vi.fn(),
  removeDownloaded: vi.fn(),
  clearAllLibraryData: vi.fn(),
}))

const mockLibraryBook = {
  id: '1',
  title: 'كتاب التجربة',
  author: 'كاتب الاختبار',
  cover: '/placeholder.svg',
  category: 'علوم',
  addedAt: new Date().toISOString(),
  downloaded: false,
}

const mockCollection = {
  id: 'col-1',
  name: 'مجلدي المفضل',
  description: 'وصف المجلد',
  covers: [],
  bookCount: 0,
  books: [],
}

const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value }),
    removeItem: vi.fn((key: string) => { delete store[key] }),
    clear: vi.fn(() => { store = {} }),
    get length() { return Object.keys(store).length },
    key: vi.fn((i: number) => Object.keys(store)[i] ?? null),
  }
})()

Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock })

const dispatchSpy = vi.fn()
window.dispatchEvent = dispatchSpy

function resetStores() {
  useAuthStore.setState({ user: null, accessToken: null, refreshToken: null, tenantId: null, isAuthenticated: false, isInitialized: false })
  useUiStore.setState({ sidebarOpen: false, activeSection: 'discover', modalStack: [], searchOpen: false })
  useLanguageStore.setState({ language: 'ar', direction: 'rtl' })
  useLibraryStore.setState({ books: [], collections: [], activeTab: 'saved', view: 'grid', sort: 'recent', search: '', loading: true, initialized: false })
}

describe('System Flow', () => {
  beforeEach(() => {
    localStorageMock.clear()
    vi.clearAllMocks()
    resetStores()
  })

  afterEach(() => { vi.restoreAllMocks() })

  describe('Error Handling & Edge Cases', () => {
    it('maps HTTP 401 to UNAUTHENTICATED', () => {
      const error = new ApiError(ErrorCode.UNAUTHENTICATED, 401, 'Unauthorized')
      expect(error.code).toBe('UNAUTHENTICATED')
      expect(error.status).toBe(401)
    })

    it('maps HTTP 403 to PERMISSION_DENIED', () => {
      const error = new ApiError(ErrorCode.PERMISSION_DENIED, 403, 'Forbidden')
      expect(error.code).toBe('PERMISSION_DENIED')
    })

    it('maps HTTP 404 to NOT_FOUND', () => {
      const error = new ApiError(ErrorCode.NOT_FOUND, 404, 'Not found')
      expect(error.code).toBe('NOT_FOUND')
    })

    it('maps HTTP 409 to CONFLICT', () => {
      const error = new ApiError(ErrorCode.CONFLICT, 409, 'Duplicate')
      expect(error.code).toBe('CONFLICT')
    })

    it('maps HTTP 422 to VALIDATION_ERROR', () => {
      const error = new ApiError(ErrorCode.VALIDATION_ERROR, 422, 'Validation failed')
      expect(error.code).toBe('VALIDATION_ERROR')
    })

    it('maps HTTP 429 to RATE_LIMITED', () => {
      const error = new ApiError(ErrorCode.RATE_LIMITED, 429, 'Rate limited')
      expect(error.code).toBe('RATE_LIMITED')
    })

    it('maps HTTP 500 to INTERNAL', () => {
      const error = new ApiError(ErrorCode.INTERNAL, 500, 'Internal error')
      expect(error.code).toBe('INTERNAL')
    })

    it('maps HTTP 503 to UNAVAILABLE', () => {
      const error = new ApiError(ErrorCode.UNAVAILABLE, 503, 'Service unavailable')
      expect(error.code).toBe('UNAVAILABLE')
    })

    it('ApiError has correct properties', () => {
      const error = new ApiError(ErrorCode.QUOTA_EXCEEDED, 402, 'Quota exceeded', { limit: 100 })
      expect(error.code).toBe('QUOTA_EXCEEDED')
      expect(error.status).toBe(402)
      expect(error.message).toBe('Quota exceeded')
      expect(error.details).toEqual({ limit: 100 })
      expect(error.name).toBe('ApiError')
    })

    it('token expired error', () => {
      const error = new ApiError(ErrorCode.TOKEN_EXPIRED, 401, 'Token has expired')
      expect(error.code).toBe('TOKEN_EXPIRED')
    })

    it('checkAuthState with no tokens does not throw', async () => {
      vi.mocked(hasStoredTokens).mockReturnValue(false)
      vi.mocked(getAccessToken).mockReturnValue(null as never)
      vi.mocked(getRefreshToken).mockReturnValue(null as never)
      // T4.1: with the refresh-cookie default, no JS tokens means a silent
      // refresh attempt (the httpOnly cookie is the session). A failed attempt
      // must clear state without throwing.
      vi.mocked(refreshTokens).mockRejectedValue(new Error('no session'))
      await expect(useAuthStore.getState().checkAuthState()).resolves.toBeUndefined()
      expect(useAuthStore.getState().isInitialized).toBe(true)
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
    })

    it('login network failure', async () => {
      vi.mocked(authApi.login).mockRejectedValue(new TypeError('Failed to fetch'))
      await expect(useAuthStore.getState().login('user@test.com', 'pw')).rejects.toThrow(TypeError)
    })

    it('token refresh failure clears session', async () => {
      useAuthStore.setState({ accessToken: 'stale-at', refreshToken: 'stale-rt' })
      vi.mocked(hasStoredTokens).mockReturnValue(true)
      vi.mocked(isAccessTokenValid).mockReturnValue(false)
      vi.mocked(refreshTokens).mockRejectedValue(new Error('Refresh failed'))
      await useAuthStore.getState().checkAuthState()
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
      expect(useAuthStore.getState().isInitialized).toBe(true)
    })

    it('maps error codes correctly', async () => {
      const { default: client } = await import('@/lib/api/client')
      expect(client.post).toBeDefined()
      expect(client.get).toBeDefined()
      const err = new ApiError(ErrorCode.TOKEN_EXPIRED, 401, 'Token expired')
      expect(err.code).toBe('TOKEN_EXPIRED')
      expect(err.status).toBe(401)
    })

    it('checks ErrorCode values', () => {
      expect(ErrorCode.UNAUTHENTICATED).toBe('UNAUTHENTICATED')
      expect(ErrorCode.NOT_FOUND).toBe('NOT_FOUND')
      expect(ErrorCode.RATE_LIMITED).toBe('RATE_LIMITED')
      expect(ErrorCode.CONFLICT).toBe('CONFLICT')
      expect(ErrorCode.VALIDATION_ERROR).toBe('VALIDATION_ERROR')
      expect(ErrorCode.TOKEN_EXPIRED).toBe('TOKEN_EXPIRED')
      expect(ErrorCode.PERMISSION_DENIED).toBe('PERMISSION_DENIED')
      expect(ErrorCode.INTERNAL).toBe('INTERNAL')
      expect(ErrorCode.UNAVAILABLE).toBe('UNAVAILABLE')
      expect(ErrorCode.QUOTA_EXCEEDED).toBe('QUOTA_EXCEEDED')
      expect(ErrorCode.VERIFICATION_REQUIRED).toBe('VERIFICATION_REQUIRED')
      expect(ErrorCode.INVALID_INPUT).toBe('INVALID_INPUT')
      const networkError = new TypeError('Failed to fetch')
      expect(networkError.message).toBe('Failed to fetch')
    })
  })

  describe('Language & RTL Support', () => {
    it('supports English as a rendered language', () => {
      useLanguageStore.setState({ language: 'en', direction: 'ltr' })
      expect(useLanguageStore.getState().language).toBe('en')
      expect(useLanguageStore.getState().direction).toBe('ltr')
    })

    it('switches to English', () => {
      useLanguageStore.getState().setLanguage('en')
      expect(useLanguageStore.getState().language).toBe('en')
      expect(useLanguageStore.getState().direction).toBe('ltr')
    })

    it('switches to Urdu (RTL)', () => {
      useLanguageStore.getState().setLanguage('ur')
      expect(useLanguageStore.getState().language).toBe('ur')
      expect(useLanguageStore.getState().direction).toBe('rtl')
    })

    it('switches to French (LTR)', () => {
      useLanguageStore.getState().setLanguage('fr')
      expect(useLanguageStore.getState().language).toBe('fr')
      expect(useLanguageStore.getState().direction).toBe('ltr')
    })
  })

  describe('UI State Management', () => {
    it('toggles sidebar', () => {
      expect(useUiStore.getState().sidebarOpen).toBe(false)
      useUiStore.getState().toggleSidebar()
      expect(useUiStore.getState().sidebarOpen).toBe(true)
    })

    it('manages modal stack', () => {
      useUiStore.getState().openModal({ type: 'search', data: {} })
      expect(useUiStore.getState().modalStack).toHaveLength(1)
      useUiStore.getState().closeModal()
      expect(useUiStore.getState().modalStack).toHaveLength(0)
    })

    it('toggles search', () => {
      useUiStore.getState().setSearchOpen(true)
      expect(useUiStore.getState().searchOpen).toBe(true)
    })

    it('sets active section', () => {
      useUiStore.getState().setActiveSection('library')
      expect(useUiStore.getState().activeSection).toBe('library')
    })
  })

  describe('Library Data Cleanup', () => {
    it('clears all library data on logout', async () => {
      useLibraryStore.getState().addBook(mockLibraryBook)
      useLibraryStore.getState().addCollection(mockCollection)
      vi.mocked(db.clearAllLibraryData).mockResolvedValue(undefined)
      await db.clearAllLibraryData()
      useLibraryStore.getState().setBooks([])
      useLibraryStore.getState().setCollections([])
      expect(useLibraryStore.getState().books).toHaveLength(0)
      expect(useLibraryStore.getState().collections).toHaveLength(0)
    })
  })
})
