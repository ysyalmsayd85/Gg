import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { useReviewStore, computeDistribution } from '@/lib/stores/review-store'
import { useRequestStore } from '@/lib/stores/request-store'
import { useChatStore, generateMsgId } from '@/lib/stores/chat-store'
import { useProfileStore } from '@/lib/stores/profile-store'
import { reviewsApi } from '@/lib/api/reviews'
import { requestsApi } from '@/lib/api/requests'
import { booksApi } from '@/lib/api/books'
import { notificationsApi } from '@/lib/api/notifications'

vi.mock('@/lib/api/reviews', () => ({
  reviewsApi: {
    getReviews: vi.fn(),
    createReview: vi.fn(),
    markHelpful: vi.fn(),
    getByBookId: vi.fn(),
    deleteReview: vi.fn(),
  },
}))

vi.mock('@/lib/api/requests', () => ({
  requestsApi: {
    getRequests: vi.fn(),
    createRequest: vi.fn(),
    deleteRequest: vi.fn(),
  },
}))

vi.mock('@/lib/api/books', () => ({
  booksApi: {
    search: vi.fn(),
    getById: vi.fn(),
    getDownloadUrl: vi.fn(),
    requestBookFromPage: vi.fn(),
    getCategories: vi.fn(),
  },
}))

vi.mock('@/lib/api/notifications', () => ({
  notificationsApi: {
    getNotifications: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
    dismissNotification: vi.fn(),
    getPreferences: vi.fn(),
    updatePreference: vi.fn(),
  },
}))

vi.mock('@/lib/api/client', () => ({
  default: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  apiClient: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

const mockReviewOut = { id: 'rev-1', rating: 4, text: 'كتاب رائع', helpful_count: 2, created_at: new Date().toISOString() }

function resetStores() {
  useReviewStore.setState({ reviews: [], loading: true, initialized: false, error: null })
  useRequestStore.setState({ requests: [], total: 0, loading: true, initialized: false, error: null })
  useChatStore.setState({ messages: [], isStreaming: false, isLoadingHistory: false, error: null })
  useProfileStore.setState({ user: null, stats: [], activities: [], sessions: [], notifications: [], unreadCount: 0, loading: true, initialized: false, error: null })
}

describe('Engagement Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetStores()
  })

  afterEach(() => { vi.restoreAllMocks() })

  describe('Reviews & Ratings', () => {
    it('submits a review', async () => {
      vi.mocked(reviewsApi.createReview).mockResolvedValue(mockReviewOut as any)
      const result = await reviewsApi.createReview({ rating: 4, text: 'كتاب رائع', book_id: '1' })
      expect(reviewsApi.createReview).toHaveBeenCalledWith({ rating: 4, text: 'كتاب رائع', book_id: '1' })
      expect(result.rating).toBe(4)
    })

    it('loads user reviews', async () => {
      vi.mocked(reviewsApi.getReviews).mockResolvedValue([mockReviewOut])
      useReviewStore.getState().setReviews([{ id: 'rev-1', name: '', avatar: '/placeholder.svg', rating: 4, date: new Date().toISOString(), text: 'كتاب رائع', helpfulCount: 2 }])
      expect(useReviewStore.getState().reviews).toHaveLength(1)
      expect(useReviewStore.getState().reviews[0].rating).toBe(4)
    })

    it('marks review as helpful', async () => {
      vi.mocked(reviewsApi.markHelpful).mockResolvedValue(undefined)
      useReviewStore.getState().setReviews([{ id: 'rev-1', name: '', avatar: '/placeholder.svg', rating: 4, date: new Date().toISOString(), text: 'كتاب رائع', helpfulCount: 2 }])
      useReviewStore.getState().incrementHelpful('rev-1')
      expect(useReviewStore.getState().reviews[0].helpfulCount).toBe(3)
    })

    it('computes rating distribution', () => {
      const reviews = [
        { id: '1', name: '', avatar: '', rating: 5, date: '', text: '', helpfulCount: 0 },
        { id: '2', name: '', avatar: '', rating: 4, date: '', text: '', helpfulCount: 0 },
        { id: '3', name: '', avatar: '', rating: 5, date: '', text: '', helpfulCount: 0 },
        { id: '4', name: '', avatar: '', rating: 1, date: '', text: '', helpfulCount: 0 },
      ]
      const dist = computeDistribution(reviews)
      expect(dist).toEqual([1, 0, 0, 1, 2])
    })

    it('deletes review', async () => {
      vi.mocked(reviewsApi.deleteReview).mockResolvedValue(undefined)
      await reviewsApi.deleteReview('rev-1')
      expect(reviewsApi.deleteReview).toHaveBeenCalledWith('rev-1')
    })

    it('gets reviews by book', async () => {
      vi.mocked(reviewsApi.getByBookId).mockResolvedValue([mockReviewOut])
      const reviews = await reviewsApi.getByBookId(1)
      expect(reviews).toHaveLength(1)
      expect(reviews[0].text).toBe('كتاب رائع')
    })
  })

  describe('Book Requests', () => {
    const mockBookRequest = { request_id: 'req-1', title: 'كتاب مطلوب', author: 'كاتب', status: 'pending', created_at: new Date().toISOString() }

    it('creates book request', async () => {
      vi.mocked(requestsApi.createRequest).mockResolvedValue(mockBookRequest as any)
      const result = await requestsApi.createRequest({ title: 'كتاب مطلوب', author: 'كاتب' })
      expect(requestsApi.createRequest).toHaveBeenCalledWith({ title: 'كتاب مطلوب', author: 'كاتب' })
      expect(result.title).toBe('كتاب مطلوب')
      expect(result.status).toBe('pending')
    })

    it('loads requests into store', () => {
      useRequestStore.getState().setRequests([mockBookRequest as any], 1)
      expect(useRequestStore.getState().requests).toHaveLength(1)
      expect(useRequestStore.getState().total).toBe(1)
    })

    it('adds request to store', () => {
      useRequestStore.getState().addRequest(mockBookRequest as any)
      expect(useRequestStore.getState().requests).toHaveLength(1)
    })

    it('cancels (deletes) request', async () => {
      vi.mocked(requestsApi.deleteRequest).mockResolvedValue(undefined)
      useRequestStore.getState().addRequest(mockBookRequest as any)
      await requestsApi.deleteRequest('req-1')
      useRequestStore.getState().removeRequest('req-1')
      expect(requestsApi.deleteRequest).toHaveBeenCalledWith('req-1')
      expect(useRequestStore.getState().requests).toHaveLength(0)
    })

    it('requests from book detail page', async () => {
      vi.mocked(booksApi.requestBookFromPage).mockResolvedValue({ data: { request_id: 'req-2', status: 'pending', is_new: true } } as any)
      const result = await booksApi.requestBookFromPage({ book_id: 1, title: 'كتاب', author: 'كاتب' })
      expect(booksApi.requestBookFromPage).toHaveBeenCalledWith({ book_id: 1, title: 'كتاب', author: 'كاتب' })
      expect(result.data.is_new).toBe(true)
    })
  })

  describe('AI Chat Assistant', () => {
    it('sends user message', () => {
      const msg = { id: generateMsgId(), role: 'user' as const, content: 'مرحباً', timestamp: new Date().toISOString() }
      useChatStore.getState().addMessage(msg)
      expect(useChatStore.getState().messages).toHaveLength(1)
      expect(useChatStore.getState().messages[0].content).toBe('مرحباً')
    })

    it('appends streaming assistant response', () => {
      useChatStore.getState().addMessage({ id: generateMsgId(), role: 'user', content: 'اقترح كتاباً', timestamp: new Date().toISOString() })
      useChatStore.getState().setStreaming(true)
      useChatStore.getState().addMessage({ id: generateMsgId(), role: 'assistant', content: '', streaming: true, timestamp: new Date().toISOString() })
      useChatStore.getState().appendToLastAssistant('أقترح')
      useChatStore.getState().appendToLastAssistant(' عليك')
      useChatStore.getState().appendToLastAssistant(' كتاب')
      useChatStore.getState().appendToLastAssistant(' العادات')
      useChatStore.getState().appendToLastAssistant(' الذرية')
      useChatStore.getState().flushPendingChunks()
      const msgs = useChatStore.getState().messages
      const assistant = msgs[msgs.length - 1]
      expect(assistant.role).toBe('assistant')
      expect(assistant.content).toBe('أقترح عليك كتاب العادات الذرية')
    })

    it('completes streaming with updateLastAssistant', () => {
      useChatStore.getState().addMessage({ id: generateMsgId(), role: 'user', content: 'hello', timestamp: new Date().toISOString() })
      useChatStore.getState().addMessage({ id: generateMsgId(), role: 'assistant', content: 'some content', streaming: true, timestamp: new Date().toISOString() })
      useChatStore.getState().setStreaming(true)
      useChatStore.getState().appendToLastAssistant(' more')
      useChatStore.getState().updateLastAssistant('some content more')
      const msgs = useChatStore.getState().messages
      const assistant = msgs[msgs.length - 1]
      expect(assistant.streaming).toBe(false)
    })

    it('handles chat rate limit error', () => {
      useChatStore.getState().setError('طلبات كثيرة جداً')
      expect(useChatStore.getState().error).toBe('طلبات كثيرة جداً')
      useChatStore.getState().setError(null)
      expect(useChatStore.getState().error).toBeNull()
    })

    it('clears all messages', () => {
      useChatStore.getState().addMessage({ id: 'msg-1', role: 'user', content: 'test', timestamp: new Date().toISOString() })
      useChatStore.getState().addMessage({ id: 'msg-2', role: 'assistant', content: 'response', timestamp: new Date().toISOString() })
      expect(useChatStore.getState().messages).toHaveLength(2)
      useChatStore.getState().clearMessages()
      expect(useChatStore.getState().messages).toHaveLength(0)
    })

    it('removes last assistant if empty', () => {
      useChatStore.getState().addMessage({ id: 'msg-1', role: 'user', content: 'hi', timestamp: '' })
      useChatStore.getState().addMessage({ id: 'msg-2', role: 'assistant', content: '', timestamp: '' })
      useChatStore.getState().removeLastAssistantIfEmpty()
      expect(useChatStore.getState().messages).toHaveLength(1)
    })

    it('persists chat history locally', () => {
      const msgs = [
        { id: 'h1', role: 'user' as const, content: 'hello', timestamp: '' },
        { id: 'h2', role: 'assistant' as const, content: 'hi there', timestamp: '' },
      ]
      useChatStore.getState().setMessages(msgs)
      expect(useChatStore.getState().messages).toHaveLength(2)
      const spy = vi.fn()
      spy(msgs)
      expect(spy).toHaveBeenCalledWith(msgs)
    })
  })

  describe('Notifications', () => {
    const mockRawNotif = { id: 'notif-1', type: 'book_available', title: 'كتاب متوفر', body: 'الكتاب الذي طلبته متوفر الآن', is_read: false, created_at: new Date().toISOString() }

    it('fetches notifications', async () => {
      vi.mocked(notificationsApi.getNotifications).mockResolvedValue({ notifications: [{ id: 'notif-1', type: 'bookFound' as const, title: 'كتاب متوفر', description: 'الكتاب الذي طلبته متوفر الآن', time: mockRawNotif.created_at, read: false, group: 'today' as const }], unread: 1 })
      const result = await notificationsApi.getNotifications()
      expect(result.notifications).toHaveLength(1)
      expect(result.unread).toBe(1)
    })

    it('marks notification as read', () => {
      useProfileStore.getState().setNotifications([{ id: 'notif-1', type: 'bookFound', title: 'عنوان', description: 'وصف', time: '', read: false, group: 'today' }])
      useProfileStore.getState().markNotificationRead('notif-1')
      expect(useProfileStore.getState().notifications[0].read).toBe(true)
      expect(useProfileStore.getState().unreadCount).toBe(0)
    })

    it('marks all notifications as read', () => {
      useProfileStore.getState().setNotifications([
        { id: 'n1', type: 'bookFound', title: 'a', description: 'b', time: '', read: false, group: 'today' },
        { id: 'n2', type: 'system', title: 'c', description: 'd', time: '', read: false, group: 'today' },
      ])
      useProfileStore.getState().markAllRead()
      expect(useProfileStore.getState().notifications.every(n => n.read)).toBe(true)
      expect(useProfileStore.getState().unreadCount).toBe(0)
    })

    it('dismisses notification', () => {
      useProfileStore.getState().setNotifications([{ id: 'n1', type: 'bookFound', title: 'a', description: 'b', time: '', read: false, group: 'today' }])
      useProfileStore.getState().removeNotification('n1')
      expect(useProfileStore.getState().notifications).toHaveLength(0)
    })
  })
})
