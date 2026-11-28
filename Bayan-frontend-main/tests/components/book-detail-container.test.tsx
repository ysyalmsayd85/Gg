import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mockPush = vi.fn()
let authenticated = false

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}))

vi.mock('@/lib/stores/auth-store', () => ({
  useAuthStore: (sel: any) => sel({ isAuthenticated: authenticated }),
}))

vi.mock('@/lib/hooks/use-book-detail', () => ({
  useBookDetail: () => ({
    book: {
      id: '7',
      title: 'Test Book',
      author: 'Author',
      category: 'Fiqh',
      categoryColor: '#123456',
      cover: '/placeholder.svg',
      rating: 0,
      year: 2020,
      language: 'العربية',
      saved: false,
      publisher: '',
      pages: 0,
      fileSize: '1 MB',
      readingLevel: 'متوسط',
      reviewsCount: 0,
      synopsis: '',
      description: '',
      tags: [],
      breadcrumbs: [],
      similar: [],
      related: [],
    },
    similarBooks: [],
    relatedBooks: [],
    loading: false,
    saved: false,
    error: null,
    handleDownload: vi.fn(),
    toggleSave: vi.fn(),
    handleShare: vi.fn(),
    refreshRating: mockRefreshRating,
  }),
}))

const mockRefreshRating = vi.fn().mockResolvedValue(undefined)
const mockSubmit = vi.fn()

vi.mock('@/lib/hooks/use-book-reviews', () => ({
  useBookReviews: () => ({
    reviews: [
      {
        id: 'r1',
        name: 'Anonymous reader',
        avatar: '/placeholder.svg',
        rating: 5,
        date: '2024-01-01',
        text: 'Existing review body',
        helpfulCount: 1,
      },
    ],
    loading: false,
    error: null,
    submitting: false,
    submit: (...args: any[]) => mockSubmit(...args),
    helpful: vi.fn(),
  }),
}))

vi.mock('@/components/explore/book-detail-screen', () => ({
  BookDetailScreen: ({ onAddToCollection }: { onAddToCollection?: (id: string) => void }) => (
    <div data-testid="detail-screen">
      {onAddToCollection && (
        <button type="button" onClick={() => onAddToCollection('7')}>
          open-collection-picker
        </button>
      )}
    </div>
  ),
}))

vi.mock('@/components/library/add-to-collection-modal', () => ({
  AddToCollectionModal: ({ open }: { open: boolean }) =>
    open ? <div data-testid="add-to-collection-modal" /> : null,
}))

vi.mock('@/lib/api/library', () => ({
  libraryApi: { addRecentlyViewed: vi.fn().mockResolvedValue(undefined) },
}))

vi.mock('@/lib/db/indexed-db', () => ({
  addRecentBook: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string, params?: Record<string, string | number>) => {
      const translations: Record<string, string> = {
        'reviews.form_aria_label': 'Write a review',
        'reviews.share_review': 'Share your review',
        'reviews.form_description': 'Tell others what you think',
        'reviews.your_rating': 'Your rating',
        'reviews.rating_required': 'Please select a rating',
        'reviews.your_review': 'Your review',
        'reviews.review_placeholder': 'Write your thoughts...',
        'reviews.min_length_error': 'Too short',
        'reviews.submitted': 'Submitted!',
        'reviews.submit': 'Submit',
        'reviews.submitting': 'Submitting…',
        'reviews.section_label': 'Reviews',
        'reviews.count_label': `${params?.count} reviews`,
        'reviews.sort_label': 'Sort',
        'reviews.sort_helpful': 'Most helpful',
        'reviews.sort_newest': 'Newest',
        'reviews.helpful_question': 'Helpful?',
        'reviews.rating_aria': `Rating ${params?.value} of ${params?.max}`,
        'reviews.star_aria': `Star ${params?.count}`,
      }
      return translations[key] || key
    },
    language: 'en',
    direction: 'ltr',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('next/image', () => ({
  default: (props: any) => <img {...props} />,
}))

import { BookDetailContainer } from '@/components/explore/book-detail-container'

async function fillAndSubmit() {
  const user = userEvent.setup()
  const stars = screen.getAllByRole('button', { name: /^Star \d$/ })
  await user.click(stars[4])
  await user.type(screen.getByRole('textbox'), 'Great book!!!')
  await user.click(screen.getByRole('button', { name: 'Submit' }))
}

describe('BookDetailContainer reviews integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRefreshRating.mockResolvedValue(undefined)
    authenticated = false
  })

  it('renders the reviews list under the form', () => {
    render(<BookDetailContainer bookId="7" />)
    expect(screen.getByTestId('detail-screen')).toBeInTheDocument()
    expect(screen.getByText('Existing review body')).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'Write a review' })).toBeInTheDocument()
  })

  it('redirects unauthenticated users to auth with redirect back to the book', async () => {
    render(<BookDetailContainer bookId="7" />)
    await fillAndSubmit()

    expect(mockPush).toHaveBeenCalledWith('/auth?redirect=/book/7')
    expect(mockSubmit).not.toHaveBeenCalled()
  })

  it('submits through the reviews API and refreshes the rating when signed in', async () => {
    authenticated = true
    mockSubmit.mockResolvedValue({ id: 'r2' })

    render(<BookDetailContainer bookId="7" />)
    await fillAndSubmit()

    expect(mockPush).not.toHaveBeenCalled()
    expect(mockSubmit).toHaveBeenCalledWith({
      rating: 5,
      text: 'Great book!!!',
      book_id: '7',
    })
    expect(mockRefreshRating).toHaveBeenCalled()
  })

  it('opens the add-to-collection picker from the actions row', async () => {
    const user = userEvent.setup()
    render(<BookDetailContainer bookId="7" />)

    expect(screen.queryByTestId('add-to-collection-modal')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'open-collection-picker' }))
    expect(screen.getByTestId('add-to-collection-modal')).toBeInTheDocument()
  })
})
