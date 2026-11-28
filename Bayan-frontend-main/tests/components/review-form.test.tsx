import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReviewForm } from '@/components/reviews/review-form'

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
        'reviews.submit_error': "Couldn't submit your review. Please try again.",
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

describe('ReviewForm', () => {
  it('renders form elements', () => {
    render(<ReviewForm />)
    expect(screen.getByText('Share your review')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Submit' })).toBeInTheDocument()
  })

  it('shows validation errors on submit with no rating', async () => {
    const user = userEvent.setup()
    render(<ReviewForm />)
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(screen.getByText('Please select a rating')).toBeInTheDocument()
  })

  it('calls onSubmit with valid data', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<ReviewForm bookId="b1" onSubmit={onSubmit} />)
    const stars = screen.getAllByRole('button', { name: /^Star \d$/ })
    await user.click(stars[4])
    const textarea = screen.getByRole('textbox')
    await user.type(textarea, 'Amazing book!')
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(onSubmit).toHaveBeenCalledWith({
      rating: 5,
      text: 'Amazing book!',
      book_id: 'b1',
    })
  })

  it('shows submitted state after submit', async () => {
    const user = userEvent.setup()
    render(<ReviewForm bookId="b1" onSubmit={vi.fn()} />)
    const stars = screen.getAllByRole('button', { name: /^Star \d$/ })
    await user.click(stars[4])
    const textarea = screen.getByRole('textbox')
    await user.type(textarea, 'Nice book!!!')
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(await screen.findByText('Submitted!')).toBeInTheDocument()
  })

  it('does not show success before the async submit resolves', async () => {
    const user = userEvent.setup()
    let resolve!: () => void
    const onSubmit = vi.fn().mockImplementation(() => new Promise<void>((r) => { resolve = r }))
    render(<ReviewForm bookId="b1" onSubmit={onSubmit} />)
    const stars = screen.getAllByRole('button', { name: /^Star \d$/ })
    await user.click(stars[4])
    await user.type(screen.getByRole('textbox'), 'Pending book!!')
    await user.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByText('Submitting…')).toBeInTheDocument()
    expect(screen.queryByText('Submitted!')).not.toBeInTheDocument()

    resolve()
    expect(await screen.findByText('Submitted!')).toBeInTheDocument()
  })

  it('clears fields after a successful submit', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<ReviewForm bookId="b1" onSubmit={onSubmit} />)
    const stars = screen.getAllByRole('button', { name: /^Star \d$/ })
    await user.click(stars[4])
    const textarea = screen.getByRole('textbox')
    await user.type(textarea, 'Amazing book!')
    await user.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByText('Submitted!')).toBeInTheDocument()
    expect(screen.getByRole('textbox')).toHaveValue('')
  })

  it('keeps text and shows an inline error when submit fails', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockRejectedValue(new Error('network down'))
    render(<ReviewForm bookId="b1" onSubmit={onSubmit} />)
    const stars = screen.getAllByRole('button', { name: /^Star \d$/ })
    await user.click(stars[4])
    const textarea = screen.getByRole('textbox')
    await user.type(textarea, 'Lost review!!')
    await user.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't submit your review. Please try again.",
    )
    // The user's input survives the failure.
    expect(textarea).toHaveValue('Lost review!!')
    expect(screen.queryByText('Submitted!')).not.toBeInTheDocument()
  })
})
