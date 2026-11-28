import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('@/lib/i18n', () => ({
  getIntlLocale: () => 'ar',
}))

vi.mock('framer-motion', () => ({
  motion: {
    article: ({ children, ...props }: any) => <article {...props}>{children}</article>,
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}))

import { ReadingChallengeCard } from '@/components/gamification/reading-challenge-card'

const inProgressChallenge = {
  id: '1',
  title: 'Read 10 Books',
  description: 'Read 10 books this month',
  progress: 5,
  target: 10,
  unit: 'books',
  deadline: '2024-12-31',
}

const completedChallenge = {
  id: '2',
  title: 'Read 5 Books',
  description: 'Read 5 books quickly',
  progress: 5,
  target: 5,
  unit: 'books',
  deadline: '2024-06-30',
  completedDate: '2024-06-15',
}

describe('ReadingChallengeCard', () => {
  it('renders in-progress challenge', () => {
    render(<ReadingChallengeCard challenge={inProgressChallenge} />)
    expect(screen.getByText('Read 10 Books')).toBeTruthy()
    expect(screen.getByText('Read 10 books this month')).toBeTruthy()
    expect(screen.getByText('gamification.progress_format')).toBeTruthy()
    expect(screen.getByText('gamification.percent_format')).toBeTruthy()
  })

  it('renders completed challenge badge', () => {
    render(<ReadingChallengeCard challenge={completedChallenge} />)
    expect(screen.getByText('gamification.completed')).toBeTruthy()
    expect(screen.getByText('gamification.challenge_complete')).toBeTruthy()
  })

  it('shows deadline for in-progress challenge', () => {
    render(<ReadingChallengeCard challenge={inProgressChallenge} />)
    expect(screen.getByText(/2024/)).toBeTruthy()
  })

  it('handles challenge with zero target', () => {
    const challenge = { ...inProgressChallenge, target: 0, progress: 0 }
    const { container } = render(<ReadingChallengeCard challenge={challenge} />)
    expect(container.firstChild).toBeTruthy()
  })

  it('treats progress >= target as complete', () => {
    const challenge = { ...inProgressChallenge, progress: 10 }
    render(<ReadingChallengeCard challenge={challenge} />)
    expect(screen.getByText('gamification.completed')).toBeTruthy()
  })
})
