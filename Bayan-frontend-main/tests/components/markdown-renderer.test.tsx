import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MarkdownRenderer } from '@/components/bayan/markdown-renderer'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string) => key,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

describe('MarkdownRenderer sanitization', () => {
  it('renders plain text unchanged', () => {
    render(<MarkdownRenderer content="Hello world" />)
    expect(screen.getByText('Hello world')).toBeDefined()
  })

  it('renders bold markdown', () => {
    render(<MarkdownRenderer content="**bold text**" />)
    expect(screen.getByText('bold text')).toBeDefined()
  })

  it('strips script tags from markdown', () => {
    const { container } = render(
      <MarkdownRenderer content={'<script>alert("xss")</script>'} />,
    )
    expect(container.innerHTML).not.toContain('<script>')
    expect(container.innerHTML).not.toContain('alert')
  })

  it('strips inline event handlers', () => {
    const { container } = render(
      <MarkdownRenderer content={'<img src=x onerror=alert(1)>'} />,
    )
    expect(container.innerHTML).not.toContain('onerror')
    expect(container.innerHTML).not.toContain('alert(1)')
  })

  it('strips dangerous HTML tags', () => {
    const { container } = render(
      <MarkdownRenderer content={'<iframe src="javascript:alert(1)"></iframe>'} />,
    )
    expect(container.innerHTML).not.toContain('iframe')
  })

  it('allows safe markdown links with target blank', () => {
    render(
      <MarkdownRenderer content={'[safe link](https://example.com)'} />,
    )
    const link = screen.getByText('safe link')
    expect(link).toBeDefined()
    expect(link.closest('a')?.getAttribute('href')).toBe('https://example.com')
  })

  it('renders code blocks safely', () => {
    render(
      <MarkdownRenderer content={'```\nconst x = 1;\n```'} />,
    )
    expect(screen.getByText('const x = 1;')).toBeDefined()
  })

  it('strips javascript: URLs in links', () => {
    const { container } = render(
      <MarkdownRenderer content={'[click](javascript:alert(1))'} />,
    )
    const link = container.querySelector('a')
    const href = link?.getAttribute('href') ?? ''
    expect(href).not.toContain('javascript')
  })
})

describe('MarkdownRenderer search highlighting (T3.4)', () => {
  it('wraps plain-text matches in ordered data-search-match marks', () => {
    const { container } = render(
      <MarkdownRenderer content="Fiqh rules and more fiqh rules" searchQuery="fiqh" />,
    )
    const marks = container.querySelectorAll('mark[data-search-match]')
    expect(marks.length).toBe(2)
    expect(marks[0].getAttribute('data-search-match')).toBe('0')
    expect(marks[1].getAttribute('data-search-match')).toBe('1')
    expect(marks[0].textContent).toMatch(/fiqh/i)
  })

  it('highlights matches across paragraphs and list items', () => {
    const { container } = render(
      <MarkdownRenderer content={'- wisdom point\n\nmore wisdom here'} searchQuery="wisdom" />,
    )
    const marks = container.querySelectorAll('mark[data-search-match]')
    expect(marks.length).toBe(2)
  })

  it('highlights matches inside table cells', () => {
    const { container } = render(
      <MarkdownRenderer
        content={'| Book | Topic |\n|---|---|\n| A | fiqh |\n| B | hadith |'}
        searchQuery="fiqh"
      />,
    )
    const marks = container.querySelectorAll('mark[data-search-match]')
    expect(marks.length).toBe(1)
    expect(marks[0].closest('td')).not.toBeNull()
  })

  it('does not add marks when the query is empty or whitespace', () => {
    const { container } = render(
      <MarkdownRenderer content="wisdom everywhere" searchQuery="   " />,
    )
    expect(container.querySelectorAll('mark[data-search-match]')).toHaveLength(0)
  })

  it('keeps sanitized output safe while highlighting', () => {
    const { container } = render(
      <MarkdownRenderer content={'<script>alert("x")</script>\n\nvisible wisdom'} searchQuery="wisdom" />,
    )
    expect(container.innerHTML).not.toContain('<script>')
    expect(container.innerHTML).not.toContain('alert')
    expect(container.querySelectorAll('mark[data-search-match]')).toHaveLength(1)
  })

  it('marks the wrapper as streaming for the cursor effect', () => {
    const { container } = render(<MarkdownRenderer content="partial answer" streaming />)
    expect(container.querySelector('.md-typing')).not.toBeNull()
  })

  it('omits the streaming class when not streaming', () => {
    const { container } = render(<MarkdownRenderer content="full answer" />)
    expect(container.querySelector('.md-typing')).toBeNull()
  })

  it('renders fenced code blocks through the premium code chrome', () => {
    const { container } = render(
      <MarkdownRenderer content={'```js\nconst x = 1;\n```'} />,
    )
    // PremiumCodeBlock renders a language chip and per-line rows.
    expect(container.textContent).toContain('const x = 1;')
    expect(container.querySelector('.bg-slate-900')).not.toBeNull()
  })

  it('detects the language from the fence info string', () => {
    render(<MarkdownRenderer content={'```python\nprint(1)\n```'} />)
    expect(screen.getByText('python')).toBeDefined()
  })
})
