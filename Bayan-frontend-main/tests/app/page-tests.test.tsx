import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useAuthStore } from '@/lib/stores/auth-store'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/lib/stores/language-store', () => ({
  useLanguageStore: () => ({
    language: 'ar',
    direction: 'rtl',
    setLanguage: vi.fn(),
    t: (key: string) => key,
  }),
  SUPPORTED_LANGUAGES: [{ code: 'ar', label: 'العربية' }],
}))

vi.mock('@/lib/feature-flags', () => ({
  isFeatureEnabled: vi.fn(),
  FEATURE_FLAGS: {},
}))

vi.mock('@/lib/hooks/use-ai-chat', () => ({
  useAIChat: () => ({
    messages: [],
    conversations: [],
    activeConversationId: null,
    isStreaming: false,
    isLoadingHistory: false,
    isLoadingConversations: false,
    selectionMode: false,
    selectedIds: [],
    sendMessage: vi.fn(),
    cancelStream: vi.fn(),
    clearMessages: vi.fn(),
    clearError: vi.fn(),
    retryLastMessage: vi.fn(),
    regenerateLastAssistant: vi.fn(),
    startVoiceInput: vi.fn(),
    stopVoiceInput: vi.fn(),
    voiceSupported: false,
    prompts: [],
    error: null,
    searchQuery: '',
    searchMatches: [],
    activeMatch: null,
    activeSearchIndex: -1,
    setSearch: vi.fn(),
    goToNextMatch: vi.fn(),
    goToPrevMatch: vi.fn(),
    toggleSelectionMode: vi.fn(),
    toggleSelected: vi.fn(),
    selectAll: vi.fn(),
    clearSelection: vi.fn(),
    deleteSelected: vi.fn(),
    copySelectedMessages: vi.fn(),
    createConversation: vi.fn(),
    selectConversation: vi.fn(),
    renameConversation: vi.fn(),
    togglePinConversation: vi.fn(),
    toggleArchiveConversation: vi.fn(),
    deleteConversation: vi.fn(),
  }),
}))

vi.mock('@/components/bayan/premium/bayan-premium-screen', () => ({
  BayanPremiumScreen: () => <div data-testid="bayan-premium-screen">Bayan Premium</div>,
}))

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ className }: { className?: string }) => <div data-testid="skeleton" className={className} />,
}))

vi.mock('next/image', () => ({
  __esModule: true,
  default: (props: any) => <img {...props} />,
}))

vi.mock('@/lib/hooks/use-library', () => ({
  useLibrary: () => ({
    books: [],
    allBooks: [],
    collections: [],
    activeTab: 'all',
    view: 'grid',
    sort: 'recent',
    search: '',
    loading: false,
    tabs: [],
    setActiveTab: vi.fn(),
    setView: vi.fn(),
    setSort: vi.fn(),
    setSearch: vi.fn(),
    toggleSave: vi.fn(),
    createCollection: vi.fn(),
    updateCollection: vi.fn(),
    deleteCollection: vi.fn(),
    addBookToCollection: vi.fn(),
    removeBookFromCollection: vi.fn(),
  }),
}))

vi.mock('@/lib/api/library', () => ({
  libraryApi: {
    getRecentlyViewed: vi.fn().mockResolvedValue([]),
  },
}))

vi.mock('@/lib/hooks/use-books', () => ({
  useBooks: () => ({
    categories: [],
    trendingBooks: [],
    categoriesLoading: false,
    booksLoading: false,
    error: null,
  }),
}))

vi.mock('@/lib/hooks/use-categories', () => ({
  useCategories: () => ({
    categoryTree: [],
    languageOptions: [],
    yearBounds: { min: 0, max: 0 },
  }),
}))

vi.mock('@/lib/hooks/use-search', () => ({
  useSearch: () => ({
    submitSearch: vi.fn(),
    clearSearch: vi.fn(),
    addRecentSearch: vi.fn(),
    recentSearches: [],
  }),
}))

const mockExploreScreen = vi.fn(() => <div data-testid="explore-screen">Explore</div>)
vi.mock('@/components/explore/explore-screen', () => ({
  ExploreScreen: (props: any) => {
    mockExploreScreen(props)
    return <div data-testid="explore-screen">Explore</div>
  },
}))

vi.mock('@/components/explore/category-results', () => ({
  CategoryResults: () => <div data-testid="category-results">Category Results</div>,
}))

vi.mock('@/components/explore/category-browse-view', () => ({
  CategoryBrowseView: () => <div data-testid="category-browse-view">Browse</div>,
}))

vi.mock('@/components/explore/book-preview-sheet', () => ({
  BookPreviewSheet: () => <div data-testid="book-preview-sheet" />,
}))

vi.mock('@/components/error-state', () => ({
  ErrorState: ({ message, onRetry }: { message: string; onRetry: () => void }) => (
    <div data-testid="error-state">
      <span>{message}</span>
      <button onClick={onRetry}>Retry</button>
    </div>
  ),
}))

vi.mock('@/components/library/my-library-screen', () => ({
  MyLibraryScreen: () => <div data-testid="my-library-screen">Library</div>,
}))

vi.mock('@/components/library/create-collection-modal', () => ({
  CreateCollectionModal: () => <div data-testid="create-collection-modal" />,
}))

vi.mock('@/components/library/collection-detail-screen', () => ({
  CollectionDetailScreen: () => <div data-testid="collection-detail-screen" />,
}))

vi.mock('@/components/publish/publish-container', () => ({
  PublishContainer: () => <div data-testid="publish-container">Publish</div>,
}))
vi.mock('@/components/feature-disabled', () => ({
  FeatureDisabled: () => <div data-testid="feature-disabled">Feature Disabled</div>,
}))

vi.mock('@/lib/api/billing', () => ({
  billingApi: {
    getTiers: vi.fn().mockResolvedValue([]),
    getCurrentPlan: vi.fn().mockResolvedValue(null),
    selectPlan: vi.fn(),
  },
}))

vi.mock('@/lib/hooks/use-auth', () => ({
  useAuth: () => ({
    isAuthenticated: false,
    isInitialized: true,
    loginLoading: false, registerLoading: false, verifyLoading: false,
    loginError: null, registerErrors: null, verifyError: null, generalError: null,
    twoFaLoading: false, twoFaError: null, twoFaChallenge: null,
    login: vi.fn(), register: vi.fn(), verifyEmail: vi.fn(),
    resendVerification: vi.fn(), googleLogin: vi.fn(), telegramLogin: vi.fn(),
    setup2fa: vi.fn(), verify2fa: vi.fn(), challenge2fa: vi.fn(),
    googleLoading: false,
  }),
}))

vi.mock('@/lib/hooks/use-google-signin', () => ({
  useGoogleSignIn: () => ({ signIn: vi.fn() }),
}))

vi.mock('@/components/bayan/auth/welcome-screen', () => ({
  WelcomeScreen: () => <div data-testid="welcome-screen" />,
}))
vi.mock('@/components/bayan/auth/login-screen', () => ({
  LoginScreen: () => <div data-testid="login-screen" />,
}))
vi.mock('@/components/bayan/auth/register-screen', () => ({
  RegisterScreen: () => <div data-testid="register-screen" />,
}))
vi.mock('@/components/bayan/auth/verify-email-screen', () => ({
  VerifyEmailScreen: () => <div data-testid="verify-email-screen" />,
}))
vi.mock('@/components/bayan/auth/forgot-password-screen', () => ({
  ForgotPasswordScreen: () => <div data-testid="forgot-password-screen" />,
}))
vi.mock('@/components/bayan/auth/reset-password-screen', () => ({
  ResetPasswordScreen: () => <div data-testid="reset-password-screen" />,
}))
vi.mock('@/components/bayan/auth/challenge-2fa-screen', () => ({
  Challenge2faScreen: () => <div data-testid="challenge-2fa-screen" />,
}))

vi.mock('@/lib/hooks/use-profile', () => ({
  useProfile: () => ({
    user: null, stats: null, activities: [], sessions: [],
    revokeSession: vi.fn(), revokeAllSessions: vi.fn(),
    deleteAccount: vi.fn(), updateProfile: vi.fn(), error: null,
  }),
}))

vi.mock('@/lib/hooks/use-notifications', () => ({
  useNotifications: () => ({
    notifications: [], unreadCount: 0,
    markAsRead: vi.fn(), markAllAsRead: vi.fn(), dismissNotification: vi.fn(),
  }),
}))

vi.mock('@/lib/hooks/use-install-prompt', () => ({
  useInstallPrompt: () => ({ canInstall: false, install: vi.fn() }),
}))

vi.mock('@/lib/hooks/use-gamification', () => ({
  useGamification: () => ({
    state: null, achievements: [],
    checkin: vi.fn(), checkinLoading: false,
  }),
}))

vi.mock('@/lib/api/gamification', () => ({
  gamificationApi: { getCheckins: vi.fn().mockResolvedValue({ data: { checkins: [] } }) },
}))

vi.mock('@/lib/api/account', () => ({
  accountApi: {
    forgotPassword: vi.fn(), resetPassword: vi.fn(),
    uploadAvatar: vi.fn(), getLoginHistory: vi.fn().mockResolvedValue({ data: { entries: [] } }),
  },
}))

vi.mock('@/lib/hooks/use-reviews', () => ({
  useReviews: () => ({
    reviews: [], distribution: undefined, error: null,
    onHelpful: vi.fn(), onDelete: vi.fn(),
  }),
}))

vi.mock('@/components/reader/reader-container', () => ({
  ReaderContainer: () => <div data-testid="reader-container" />,
}))

vi.mock('@/components/reviews/review-list', () => ({
  ReviewList: () => <div data-testid="review-list" />,
}))

import { isFeatureEnabled } from '@/lib/feature-flags'

describe('app pages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      user: null, accessToken: null, refreshToken: null,
      tenantId: null, isAuthenticated: false, isInitialized: true,
    })
  })

  describe('publish page', () => {
    it('renders spinner when not authenticated', async () => {
      const { default: PublishPage } = await import('@/app/publish/page.client')
      const { container } = render(<PublishPage />)
      expect(container.querySelector('.animate-spin')).toBeTruthy()
    })

    it('renders feature disabled when flag is off', async () => {
      vi.mocked(isFeatureEnabled).mockReturnValue(false)
      useAuthStore.setState({ isAuthenticated: true, isInitialized: true, user: { id: '1' } as any })
      const { default: PublishPage } = await import('@/app/publish/page.client')
      render(<PublishPage />)
      expect(screen.getByTestId('feature-disabled')).toBeTruthy()
    })

    it('renders publish container when authenticated and feature enabled', async () => {
      vi.mocked(isFeatureEnabled).mockReturnValue(true)
      useAuthStore.setState({ isAuthenticated: true, isInitialized: true, user: { id: '1' } as any })
      const { default: PublishPage } = await import('@/app/publish/page.client')
      render(<PublishPage />)
      expect(screen.getByTestId('publish-container')).toBeTruthy()
    })
  })

  describe('reviews page', () => {
    it('renders spinner when not authenticated', async () => {
      const { default: ReviewsPage } = await import('@/app/reviews/page.client')
      const { container } = render(<ReviewsPage />)
      expect(container.querySelector('.animate-spin')).toBeTruthy()
    })

    it('renders feature disabled message when flag is off', async () => {
      vi.mocked(isFeatureEnabled).mockReturnValue(false)
      useAuthStore.setState({ isAuthenticated: true, isInitialized: true, user: { id: '1' } as any })
      const { default: ReviewsPage } = await import('@/app/reviews/page.client')
      render(<ReviewsPage />)
      expect(screen.getByText('common.feature_disabled')).toBeTruthy()
    })

    it('renders reviews content when authenticated and feature enabled', async () => {
      vi.mocked(isFeatureEnabled).mockReturnValue(true)
      useAuthStore.setState({ isAuthenticated: true, isInitialized: true, user: { id: '1' } as any })
      const { default: ReviewsPage } = await import('@/app/reviews/page.client')
      render(<ReviewsPage />)
      expect(screen.getByTestId('review-list')).toBeTruthy()
    })
  })

  describe('reader page', () => {
    it('renders spinner when not authenticated', async () => {
      const { default: ReaderPage } = await import('@/app/reader/page.client')
      const { container } = render(<ReaderPage bookId={null} />)
      expect(container.querySelector('.animate-spin')).toBeTruthy()
    })

    it('renders feature disabled when flag is off', async () => {
      vi.mocked(isFeatureEnabled).mockReturnValue(false)
      useAuthStore.setState({ isAuthenticated: true, isInitialized: true, user: { id: '1' } as any })
      const { default: ReaderPage } = await import('@/app/reader/page.client')
      render(<ReaderPage bookId={null} />)
      expect(screen.getByTestId('feature-disabled')).toBeTruthy()
    })

    it('renders reader container when authenticated and feature enabled', async () => {
      vi.mocked(isFeatureEnabled).mockReturnValue(true)
      useAuthStore.setState({ isAuthenticated: true, isInitialized: true, user: { id: '1' } as any })
      const { default: ReaderPage } = await import('@/app/reader/page.client')
      render(<ReaderPage bookId="42" />)
      expect(screen.getByTestId('reader-container')).toBeTruthy()
    })
  })

  describe('bayan page', () => {
    it('renders spinner when not authenticated', async () => {
      const { default: BayanPage } = await import('@/app/bayan/page.client')
      const { container } = render(<BayanPage />)
      expect(container.querySelector('.animate-spin')).toBeTruthy()
    })

    it('renders feature disabled when CHAT flag is off', async () => {
      vi.mocked(isFeatureEnabled).mockReturnValue(false)
      useAuthStore.setState({ isAuthenticated: true, isInitialized: true, user: { id: '1' } as any })
      const { default: BayanPage } = await import('@/app/bayan/page.client')
      render(<BayanPage />)
      expect(screen.getByText('common.feature_disabled')).toBeTruthy()
    })

    it('renders bayan premium screen when authenticated and feature enabled', async () => {
      vi.mocked(isFeatureEnabled).mockReturnValue(true)
      useAuthStore.setState({ isAuthenticated: true, isInitialized: true, user: { id: '1', display_name: 'Test', email: 'test@test.com' } as any })
      const { default: BayanPage } = await import('@/app/bayan/page.client')
      render(<BayanPage />)
      expect(screen.getByTestId('bayan-premium-screen')).toBeTruthy()
    })
  })

  describe('explore page', () => {
    it('renders spinner when not authenticated', async () => {
      const { default: ExplorePage } = await import('@/app/explore/page.client')
      const { container } = render(<ExplorePage />)
      expect(container.querySelector('.animate-spin')).toBeTruthy()
    })

    it('renders explore screen when authenticated', async () => {
      useAuthStore.setState({ isAuthenticated: true, isInitialized: true, user: { id: '1' } as any })
      const { default: ExplorePage } = await import('@/app/explore/page.client')
      render(<ExplorePage />)
      expect(screen.getByTestId('explore-screen')).toBeTruthy()
    })
  })

  describe('library page', () => {
    it('renders spinner when not authenticated', async () => {
      const { default: LibraryPage } = await import('@/app/library/page.client')
      const { container } = render(<LibraryPage />)
      expect(container.querySelector('.animate-spin')).toBeTruthy()
    })

    it('renders feature disabled when LIBRARY flag is off', async () => {
      vi.mocked(isFeatureEnabled).mockReturnValue(false)
      useAuthStore.setState({ isAuthenticated: true, isInitialized: true, user: { id: '1' } as any })
      const { default: LibraryPage } = await import('@/app/library/page.client')
      render(<LibraryPage />)
      expect(screen.getByText('common.feature_disabled')).toBeTruthy()
    })

    it('renders library screen when authenticated and feature enabled', async () => {
      vi.mocked(isFeatureEnabled).mockReturnValue(true)
      useAuthStore.setState({ isAuthenticated: true, isInitialized: true, user: { id: '1' } as any })
      const { default: LibraryPage } = await import('@/app/library/page.client')
      render(<LibraryPage />)
      expect(screen.getByTestId('my-library-screen')).toBeTruthy()
    })
  })

  describe('billing page', () => {
    it('renders loading spinner initially', async () => {
      useAuthStore.setState({ isAuthenticated: true, isInitialized: true, user: { id: '1' } as any })
      const { default: BillingPage } = await import('@/app/billing/page.client')
      const { container } = render(<BillingPage />)
      expect(container.querySelector('.animate-spin')).toBeTruthy()
    })
  })
})
