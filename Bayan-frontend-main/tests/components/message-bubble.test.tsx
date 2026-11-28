import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('@/lib/api/chat', () => ({
  chatApi: {
    reactToMessage: vi.fn(),
    removeMessageReaction: vi.fn(),
  },
}))

vi.mock('next/image', () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={props.alt} src={props.src} />
  ),
}))

import { PremiumMessageBubble } from '@/components/bayan/premium/message-bubble'
import { chatApi } from '@/lib/api/chat'

const baseAssistant = {
  id: 'm1',
  role: 'assistant' as const,
  content: 'Assistant reply',
}

function renderBubble(message = baseAssistant) {
  return render(<PremiumMessageBubble message={message} />)
}

function revealActions() {
  fireEvent.click(screen.getByText('Assistant reply'))
}

describe('PremiumMessageBubble reactions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(chatApi.reactToMessage).mockResolvedValue({ message_id: 'm1', reaction: 'like', bookmarked: false })
    vi.mocked(chatApi.removeMessageReaction).mockResolvedValue({ message_id: 'm1', reaction: null, bookmarked: false })
  })

  it('hides reaction actions while streaming', () => {
    renderBubble({ ...baseAssistant, streaming: true })
    revealActions()
    expect(screen.queryByLabelText('Like')).toBeNull()
  })

  it('hydrates liked state from message.reaction', () => {
    renderBubble({ ...baseAssistant, reaction: 'like' })
    revealActions()
    expect(screen.getByLabelText('aria.like').className).toContain('text-emerald-500')
    expect(screen.getByLabelText('aria.dislike').className).not.toContain('text-destructive')
  })

  it('hydrates disliked and bookmarked state from message props', () => {
    renderBubble({ ...baseAssistant, reaction: 'dislike', bookmarked: true })
    revealActions()
    expect(screen.getByLabelText('aria.dislike').className).toContain('text-destructive')
    expect(screen.getByLabelText('aria.bookmark_message').className).toContain('text-yellow-500')
  })

  it('persists a like via POST', async () => {
    renderBubble()
    revealActions()
    fireEvent.click(screen.getByLabelText('aria.like'))
    expect(screen.getByLabelText('aria.like').className).toContain('text-emerald-500')
    await waitFor(() => expect(chatApi.reactToMessage).toHaveBeenCalledWith('m1', 'like'))
  })

  it('toggling like off calls DELETE', async () => {
    renderBubble({ ...baseAssistant, reaction: 'like' })
    revealActions()
    fireEvent.click(screen.getByLabelText('aria.like'))
    await waitFor(() => expect(chatApi.removeMessageReaction).toHaveBeenCalledWith('m1', 'like'))
  })

  it('dislike clears like and persists dislike', async () => {
    renderBubble({ ...baseAssistant, reaction: 'like' })
    revealActions()
    fireEvent.click(screen.getByLabelText('aria.dislike'))
    expect(screen.getByLabelText('aria.dislike').className).toContain('text-destructive')
    expect(screen.getByLabelText('aria.like').className).not.toContain('text-emerald-500')
    await waitFor(() => expect(chatApi.reactToMessage).toHaveBeenCalledWith('m1', 'dislike'))
  })

  it('persists bookmark toggle', async () => {
    renderBubble()
    revealActions()
    fireEvent.click(screen.getByLabelText('aria.bookmark_message'))
    expect(screen.getByLabelText('aria.bookmark_message').className).toContain('text-yellow-500')
    await waitFor(() => expect(chatApi.reactToMessage).toHaveBeenCalledWith('m1', 'bookmark'))
  })

  it('rolls back optimistic state when persistence fails', async () => {
    vi.mocked(chatApi.reactToMessage).mockRejectedValue(new Error('404'))
    renderBubble()
    revealActions()
    fireEvent.click(screen.getByLabelText('aria.bookmark_message'))
    expect(screen.getByLabelText('aria.bookmark_message').className).toContain('text-yellow-500')
    await waitFor(() =>
      expect(screen.getByLabelText('aria.bookmark_message').className).not.toContain('text-yellow-500'),
    )
  })
})

describe('PremiumMessageBubble search highlighting (T3.1)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('marks every occurrence of the query with stable ordinals', () => {
    render(
      <PremiumMessageBubble
        message={{ ...baseAssistant, content: 'alpha beta alpha' }}
        searchQuery="alpha"
      />,
    )
    const marks = screen.getAllByText('alpha')
    expect(marks).toHaveLength(2)
    expect(marks[0].getAttribute('data-search-match')).toBe('0')
    expect(marks[1].getAttribute('data-search-match')).toBe('1')
  })

  it('renders plain text when there is no query', () => {
    render(<PremiumMessageBubble message={{ ...baseAssistant, content: 'alpha beta' }} />)
    expect(document.querySelector('[data-search-match]')).toBeNull()
    expect(screen.getByText(/alpha beta/)).toBeTruthy()
  })

  it('highlights matches inside user messages too', () => {
    render(
      <PremiumMessageBubble
        message={{ id: 'u1', role: 'user', content: 'find me here' }}
        searchQuery="me"
      />,
    )
    expect(screen.getByText('me').getAttribute('data-search-match')).toBe('0')
  })

  it('scrolls the active match into view', () => {
    const spy = vi.fn()
    Element.prototype.scrollIntoView = spy
    render(
      <PremiumMessageBubble
        message={{ ...baseAssistant, content: 'alpha beta alpha' }}
        searchQuery="alpha"
        activeMatchOccurrence={1}
      />,
    )
    expect(spy).toHaveBeenCalled()
    delete (Element.prototype as unknown as { scrollIntoView?: unknown }).scrollIntoView
  })
})

describe('PremiumMessageBubble local-id reaction guard (T3.4)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('disables like/dislike/bookmark while the id is client-generated', async () => {
    renderBubble({ ...baseAssistant, isLocal: true })
    revealActions()
    expect(screen.getByLabelText('aria.like')).toHaveProperty('disabled', true)
    expect(screen.getByLabelText('aria.dislike')).toHaveProperty('disabled', true)
    expect(screen.getByLabelText('aria.bookmark_message')).toHaveProperty('disabled', true)

    fireEvent.click(screen.getByLabelText('aria.like'))
    await waitFor(() => expect(chatApi.reactToMessage).not.toHaveBeenCalled())
  })

  it('keeps reactions enabled once the server id is reconciled', () => {
    renderBubble({ ...baseAssistant, isLocal: false })
    revealActions()
    expect(screen.getByLabelText('aria.like')).toHaveProperty('disabled', false)
  })

  it('leaves copy/share usable regardless of id state', () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    try {
      renderBubble({ ...baseAssistant, isLocal: true })
      revealActions()
      expect(screen.getByLabelText('aria.copy_message')).toHaveProperty('disabled', false)
      expect(screen.getByLabelText('aria.share_message')).toHaveProperty('disabled', false)
    } finally {
      Reflect.deleteProperty(navigator as unknown as Record<string, unknown>, 'clipboard')
    }
  })
})

describe('PremiumMessageBubble share (T3.1)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('uses Web Share when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    try {
      renderBubble()
      revealActions()
      fireEvent.click(screen.getByLabelText('aria.share_message'))
      await waitFor(() => expect(share).toHaveBeenCalledWith({ text: 'Assistant reply' }))
    } finally {
      Reflect.deleteProperty(navigator as unknown as Record<string, unknown>, 'share')
    }
  })

  it('falls back to copying when Web Share is unavailable', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderBubble()
    revealActions()
    fireEvent.click(screen.getByLabelText('aria.share_message'))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('Assistant reply'))
  })

  it('falls back to copying when Web Share is cancelled', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    Object.defineProperty(navigator, 'share', { value: vi.fn().mockRejectedValue(new Error('AbortError')), configurable: true })
    try {
      renderBubble()
      revealActions()
      fireEvent.click(screen.getByLabelText('aria.share_message'))
      await waitFor(() => expect(writeText).toHaveBeenCalledWith('Assistant reply'))
    } finally {
      Reflect.deleteProperty(navigator as unknown as Record<string, unknown>, 'share')
    }
  })
})

describe('PremiumMessageBubble formatting', () => {
  it('renders "now" for timestamps under a minute', () => {
    renderBubble({ ...baseAssistant, createdAt: new Date(Date.now() - 20_000).toISOString() })
    expect(screen.getByText('bayan.now')).toBeTruthy()
  })

  it('renders minutes-ago phrasing inside the hour', () => {
    renderBubble({ ...baseAssistant, createdAt: new Date(Date.now() - 5 * 60_000).toISOString() })
    expect(screen.getByText('bayan.minutes_ago')).toBeTruthy()
  })

  it('renders a localized date for messages older than a day', () => {
    renderBubble({ ...baseAssistant, createdAt: new Date(Date.now() - 3 * 86_400_000).toISOString() })
    const text = document.body.textContent ?? ''
    expect(text).not.toContain('bayan.now')
    expect(text).not.toContain('bayan.minutes_ago')
    expect(text).not.toContain('bayan.hours_ago')
    // A calendar date renders localized numerals (Latin or Arabic-Indic).
    expect(/[0-9٠-٩]/.test(text)).toBe(true)
  })

  it('renders time from the timestamp fallback when createdAt is missing', () => {
    renderBubble({ ...baseAssistant, createdAt: undefined, timestamp: new Date(Date.now() - 30_000).toISOString() })
    expect(screen.getByText('bayan.now')).toBeTruthy()
  })
})

describe('PremiumMessageBubble content', () => {
  it('renders attached images with their urls', () => {
    render(
      <PremiumMessageBubble
        message={{
          id: 'u9',
          role: 'user',
          content: 'look',
          images: [{ id: 'i1', url: 'https://cdn/x.png', width: 512, height: 256 }],
        }}
      />,
    )
    // D4-chat: the alt fallback is localized (t() echoes the key in this mock).
    const img = screen.getByAltText('bayan.image_uploaded_alt') as HTMLImageElement
    expect(img.getAttribute('src')).toContain('x.png')
  })

  it('renders book listings with titles and authors', () => {
    render(
      <PremiumMessageBubble
        message={{
          ...baseAssistant,
          books: [{ id: 'b1', title: 'My Book', author: 'An Author', cover: 'https://cdn/c.png' }],
        }}
      />,
    )
    expect(screen.getByText('My Book')).toBeTruthy()
    expect(screen.getByText('An Author')).toBeTruthy()
  })

  it('expands and collapses long assistant messages', () => {
    const original = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight')
    Object.defineProperty(Element.prototype, 'scrollHeight', { configurable: true, value: 4000 })
    try {
      renderBubble({ ...baseAssistant, content: 'long '.repeat(200) })
      expect(screen.getByText('bayan.read_more')).toBeTruthy()
      fireEvent.click(screen.getByText('bayan.read_more'))
      expect(screen.queryByText('bayan.read_more')).toBeNull()
      expect(screen.getByText('bayan.collapse')).toBeTruthy()
      fireEvent.click(screen.getByText('bayan.collapse'))
      expect(screen.getByText('bayan.read_more')).toBeTruthy()
    } finally {
      if (original) Object.defineProperty(Element.prototype, 'scrollHeight', original)
      else Reflect.deleteProperty(Element.prototype, 'scrollHeight')
    }
  })

  it('does not offer expand when the message is short', () => {
    renderBubble({ ...baseAssistant, content: 'short' })
    expect(screen.queryByText('bayan.read_more')).toBeNull()
  })
})

describe('PremiumMessageBubble editing and deletion', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('edits and saves a user message', async () => {
    const onEdit = vi.fn()
    const message = { id: 'u1', role: 'user' as const, content: 'original' }
    const { rerender } = render(<PremiumMessageBubble message={message} onEditMessage={onEdit} />)
    fireEvent.click(screen.getByText('original'))
    fireEvent.click(screen.getByLabelText('aria.edit_message'))
    const textarea = screen.getByRole('textbox') as HTMLTextAreaElement
    fireEvent.change(textarea, { target: { value: 'edited' } })
    fireEvent.click(screen.getByLabelText('aria.save_edit'))
    expect(onEdit).toHaveBeenCalledWith('u1', 'edited')
    rerender(<PremiumMessageBubble message={{ ...message, content: 'edited' }} onEditMessage={onEdit} />)
    expect(screen.getByText('edited')).toBeTruthy()
  })

  it('cancels editing and restores the original draft', () => {
    const message = { id: 'u1', role: 'user' as const, content: 'original' }
    render(<PremiumMessageBubble message={message} />)
    fireEvent.click(screen.getByText('original'))
    fireEvent.click(screen.getByLabelText('aria.edit_message'))
    const textarea = screen.getByRole('textbox') as HTMLTextAreaElement
    fireEvent.change(textarea, { target: { value: 'rogue' } })
    fireEvent.click(screen.getByLabelText('aria.cancel_edit'))
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByText('original')).toBeTruthy()
  })

  it('hides editing UI while a user message is streaming', () => {
    render(<PremiumMessageBubble message={{ id: 'u1', role: 'user', content: 'x', streaming: true }} />)
    fireEvent.click(screen.getByText('x'))
    expect(screen.queryByLabelText('aria.edit_message')).toBeNull()
  })

  it('deletes messages through the provided handler', () => {
    const onDelete = vi.fn()
    render(<PremiumMessageBubble message={baseAssistant} onDeleteMessage={onDelete} />)
    fireEvent.click(screen.getByText('Assistant reply'))
    fireEvent.click(screen.getByLabelText('aria.delete_message'))
    expect(onDelete).toHaveBeenCalledWith('m1')
  })
})

