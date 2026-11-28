import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SmartSearchBar } from '@/components/explore/smart-search-bar'
import type { SearchSuggestion } from '@/lib/types/explore'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}))

const mockSuggestions: SearchSuggestion[] = [
  { label: 'Arabic Literature', type: 'category', payload: 'arabic-lit' },
  { label: 'The Great Book', type: 'book', payload: '123' },
]

describe('SmartSearchBar', () => {
  const defaultProps = {
    value: '',
    onChange: vi.fn(),
    suggestions: mockSuggestions,
    recentSearches: [],
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders input with placeholder', () => {
    render(<SmartSearchBar {...defaultProps} />)
    expect(screen.getByPlaceholderText('explore.search_placeholder')).toBeTruthy()
  })

  it('renders custom placeholder', () => {
    render(<SmartSearchBar {...defaultProps} placeholder="Search books..." />)
    expect(screen.getByPlaceholderText('Search books...')).toBeTruthy()
  })

  it('calls onChange when typing', () => {
    const onChange = vi.fn()
    render(<SmartSearchBar {...defaultProps} onChange={onChange} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'test' } })
    expect(onChange).toHaveBeenCalledWith('test')
  })

  it('shows suggestions when input has value', () => {
    render(<SmartSearchBar {...defaultProps} value="Arabic" />)
    fireEvent.focus(screen.getByRole('textbox'))
    expect(screen.getByText('Arabic Literature')).toBeTruthy()
  })

  it('shows recent searches when no input', () => {
    render(<SmartSearchBar {...defaultProps} recentSearches={['Recent 1', 'Recent 2']} />)
    fireEvent.focus(screen.getByRole('textbox'))
    expect(screen.getByText('explore.recent_searches')).toBeTruthy()
  })

  it('calls onSearch when suggestion is clicked', () => {
    const onSearch = vi.fn()
    render(<SmartSearchBar {...defaultProps} value="Arabic" onSearch={onSearch} />)
    fireEvent.focus(screen.getByRole('textbox'))
    const suggestion = screen.getByText('Arabic Literature')
    fireEvent.click(suggestion)
    expect(onSearch).toHaveBeenCalledWith('Arabic Literature')
  })

  it('clears input when clear button clicked', () => {
    const onChange = vi.fn()
    render(<SmartSearchBar {...defaultProps} value="test" onChange={onChange} />)
    const clearBtn = screen.getByLabelText('explore.clear_search')
    fireEvent.click(clearBtn)
    expect(onChange).toHaveBeenCalledWith('')
  })
})
