import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('@/lib/hooks/use-rtl', () => ({
  useRTL: () => ({ direction: 'rtl' }),
}))

vi.mock('framer-motion', () => ({
  motion: {
    button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
      <button type="submit" {...props}>{children}</button>
    ),
  },
  AnimatePresence: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}))

import { SearchBarRow } from '@/components/bayan/premium/search-bar-row'
import { PremiumInputArea } from '@/components/bayan/premium/input-area'
import { PremiumHeader } from '@/components/bayan/premium/header'

describe('SearchBarRow match counter (T3.1)', () => {
  it('shows the active match position when there are matches', () => {
    render(<SearchBarRow query="حكمة" onQueryChange={() => {}} matchCount={3} activeIndex={1} />)
    expect(screen.getByTestId('search-counter').textContent).toBe('2/3')
  })

  it('shows 0/0 when the query has no matches', () => {
    render(<SearchBarRow query="zzz" onQueryChange={() => {}} matchCount={0} activeIndex={0} />)
    expect(screen.getByTestId('search-counter').textContent).toBe('0/0')
  })

  it('hides the counter while the query is empty', () => {
    render(<SearchBarRow query="" onQueryChange={() => {}} matchCount={0} activeIndex={0} />)
    expect(screen.queryByTestId('search-counter')).toBeNull()
  })
})

describe('PremiumInputArea voice mic (T3.1)', () => {
  const base = {
    value: '',
    onChange: vi.fn(),
    onSend: vi.fn(),
    onToggleRecording: vi.fn(),
  }

  it('hides the mic button when voice is unsupported', () => {
    render(<PremiumInputArea {...base} voiceSupported={false} />)
    expect(screen.queryByLabelText('aria.voice_input')).toBeNull()
  })

  it('shows the mic button by default and on explicit support', () => {
    const { unmount } = render(<PremiumInputArea {...base} />)
    expect(screen.getByLabelText('aria.voice_input')).toBeTruthy()
    unmount()
    render(<PremiumInputArea {...base} voiceSupported />)
    expect(screen.getByLabelText('aria.voice_input')).toBeTruthy()
  })
})

describe('PremiumHeader menu (T3.1)', () => {
  it('no longer offers a mute-notifications action (no handler existed)', () => {
    render(<PremiumHeader />)
    fireEvent.click(screen.getByLabelText('aria.menu'))
    expect(screen.queryByText('bayan.mute_notifications')).toBeNull()
    // The wired actions remain.
    expect(screen.getByText('bayan.rename_chat')).toBeTruthy()
    expect(screen.getByText('bayan.delete_chat')).toBeTruthy()
  })
})
