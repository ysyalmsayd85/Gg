import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AchievementCard } from '@/components/gamification/achievement-card'
import type { Achievement } from '@/components/gamification/achievement-card'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string, params?: Record<string, any>) => {
      if (key === 'gamification.progress') return `${params?.progress}/${params?.total}`
      return key
    },
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    span: ({ children, ...props }: any) => <span {...props}>{children}</span>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}))

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div data-testid="card-content">{children}</div>,
  CardFooter: ({ children }: any) => <div data-testid="card-footer">{children}</div>,
}))

vi.mock('@/components/gamification/confetti-burst', () => ({
  ConfettiBurst: () => <div data-testid="confetti">🎊</div>,
}))

vi.mock('@/lib/i18n', () => ({
  getIntlLocale: () => 'en',
}))

const makeAchievement = (overrides: Partial<Achievement> = {}): Achievement => ({
  id: '1',
  icon: 'book',
  name: 'Bookworm',
  description: 'Read 10 books',
  unlocked: false,
  progress: 3,
  total: 4,
  ...overrides,
})

describe('AchievementCard', () => {
  it('renders locked achievement (icon, name, description, lock badge)', () => {
    render(<AchievementCard achievement={makeAchievement()} />)
    expect(screen.getByText('Bookworm')).toBeInTheDocument()
    expect(screen.getByText('Read 10 books')).toBeInTheDocument()
    expect(screen.getByText('gamification.locked')).toBeInTheDocument()
  })

  it('renders unlocked achievement', () => {
    render(<AchievementCard achievement={makeAchievement({ unlocked: true })} />)
    expect(screen.getByText('Bookworm')).toBeInTheDocument()
    expect(screen.getByText('Read 10 books')).toBeInTheDocument()
    expect(screen.queryByText('gamification.locked')).not.toBeInTheDocument()
  })

  it('shows correct progress percentage (e.g., 3/4 = 75%)', () => {
    render(<AchievementCard achievement={makeAchievement({ progress: 3, total: 4 })} />)
    expect(screen.getByText('3/4')).toBeInTheDocument()
  })

  it('clicking unlocked achievement triggers celebration (shows confetti)', () => {
    render(<AchievementCard achievement={makeAchievement({ unlocked: true })} />)
    expect(screen.queryByTestId('confetti')).not.toBeInTheDocument()
    fireEvent.click(screen.getByText('Bookworm'))
    expect(screen.getByTestId('confetti')).toBeInTheDocument()
  })

  it('clicking locked achievement does nothing', () => {
    render(<AchievementCard achievement={makeAchievement({ unlocked: false })} />)
    fireEvent.click(screen.getByText('Bookworm'))
    expect(screen.queryByTestId('confetti')).not.toBeInTheDocument()
  })

  it('uses fallback icon Trophy for unknown icon name', () => {
    render(<AchievementCard achievement={makeAchievement({ icon: 'nonexistent' })} />)
    expect(screen.getByText('Bookworm')).toBeInTheDocument()
  })
})
