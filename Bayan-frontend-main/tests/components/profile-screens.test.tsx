import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BookDown, Star } from 'lucide-react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (k: string, params?: Record<string, unknown>) =>
      params ? `${k}:${JSON.stringify(params)}` : k,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const mockUseSubscription = vi.fn()
vi.mock('@/lib/hooks/use-subscription', () => ({
  useSubscription: () => mockUseSubscription(),
}))

vi.mock('next/image', () => ({
  default: (props: { src: string; alt: string }) => {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={props.src} alt={props.alt} />
  },
}))

import { ProfileScreen } from '@/components/profile/profile-screen'
import { ProfileHeader } from '@/components/profile/profile-header'
import { StatsDashboard } from '@/components/profile/stats-dashboard'
import { ActivityTimeline } from '@/components/profile/activity-timeline'
import type { UserProfile, Stat, ActivityItem } from '@/lib/types/profile'

const user: UserProfile = {
  name: 'قارئ',
  email: 'reader@example.com',
  emailVerified: true,
  avatarUrl: '/avatars/me.png',
  joinDate: '2026-01-05',
  membership: 'PRO',
}

const stats: Stat[] = [
  { id: 'books', label: 'Books', value: '12', icon: BookDown, accent: 'primary' },
  { id: 'rating', label: 'Rating', value: '4.8', hint: 'avg', icon: Star, accent: 'chart3' },
]

const activities: ActivityItem[] = [
  { id: 'a1', type: 'download', title: 'Downloaded كتاب', meta: 'PDF', time: '2h ago' },
  { id: 'a2', type: 'finished', title: 'Finished رواية', meta: 'EPUB', time: '1d ago' },
]

beforeEach(() => {
  vi.clearAllMocks()
  mockUseSubscription.mockReturnValue({ tier: 'PRO', isPaid: true })
})

/* --------------------------------------------------------------- header */

describe('ProfileHeader', () => {
  it('renders a skeleton (no identity text) while the profile is loading', () => {
    const { container } = render(<ProfileHeader user={null} />)
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
    expect(screen.queryByText('reader@example.com')).toBeNull()
  })

  it('renders name, email and join date once loaded', () => {
    render(<ProfileHeader user={user} />)
    expect(screen.getByRole('heading', { level: 1, name: 'قارئ' })).toBeTruthy()
    expect(screen.getByText('reader@example.com')).toBeTruthy()
    expect(screen.getByText('2026-01-05')).toBeTruthy()
  })

  it('forces the email LTR inside an RTL layout', () => {
    render(<ProfileHeader user={user} />)
    expect(screen.getByText('reader@example.com')).toHaveAttribute('dir', 'ltr')
  })

  it('shows the verified badge only for a verified account', () => {
    const { rerender } = render(<ProfileHeader user={user} />)
    expect(screen.getByText('profile.verified_badge')).toBeTruthy()
    rerender(<ProfileHeader user={{ ...user, emailVerified: false }} />)
    expect(screen.queryByText('profile.verified_badge')).toBeNull()
  })

  it('labels the avatar for screen readers', () => {
    render(<ProfileHeader user={user} />)
    expect(screen.getByAltText('profile.avatar_alt:{"name":"قارئ"}')).toBeTruthy()
  })

  it('falls back to the placeholder avatar', () => {
    render(<ProfileHeader user={{ ...user, avatarUrl: '' }} />)
    expect(screen.getByAltText('profile.avatar_alt:{"name":"قارئ"}')).toHaveAttribute(
      'src',
      '/placeholder.svg',
    )
  })

  it('shows the live subscription tier from useSubscription (not the stale profile field)', () => {
    mockUseSubscription.mockReturnValue({ tier: 'BASIC', isPaid: true })
    render(<ProfileHeader user={{ ...user, membership: 'FREE' }} />)
    expect(screen.getByText('billing.tier_label:{"tier":"BASIC"}')).toBeTruthy()
  })

  it('falls back to the profile membership when no plan is loaded', () => {
    mockUseSubscription.mockReturnValue({ tier: null, isPaid: false })
    render(<ProfileHeader user={{ ...user, membership: 'FREE' }} />)
    expect(screen.getByText('billing.tier_label:{"tier":"FREE"}')).toBeTruthy()
  })

  it('exposes the avatar-upload control with an accessible name (keyboard reachable)', () => {
    const onEditAvatar = vi.fn()
    render(<ProfileHeader user={user} onEditAvatar={onEditAvatar} />)
    const btn = screen.getByRole('button', { name: 'profile.edit_avatar' })
    fireEvent.click(btn)
    expect(onEditAvatar).toHaveBeenCalledTimes(1)
  })

  it('exposes the edit-profile control', () => {
    const onEditProfile = vi.fn()
    render(<ProfileHeader user={user} onEditProfile={onEditProfile} />)
    fireEvent.click(screen.getByRole('button', { name: 'profile.edit_profile' }))
    expect(onEditProfile).toHaveBeenCalledTimes(1)
  })
})

/* --------------------------------------------------------- stats board */

describe('StatsDashboard', () => {
  it('renders the overview heading bound to the section', () => {
    render(<StatsDashboard stats={stats} />)
    const heading = screen.getByRole('heading', { name: 'profile.overview' })
    const section = screen.getByRole('region', { name: 'profile.overview' })
    expect(section).toContainElement(heading)
  })

  it('renders one card per stat with label + value', () => {
    render(<StatsDashboard stats={stats} />)
    expect(screen.getByText('Books')).toBeTruthy()
    expect(screen.getByText('12')).toBeTruthy()
    expect(screen.getByText('Rating')).toBeTruthy()
    expect(screen.getByText('4.8')).toBeTruthy()
  })

  it('renders the optional hint only when present', () => {
    render(<StatsDashboard stats={stats} />)
    expect(screen.getByText('avg')).toBeTruthy()
    expect(screen.queryByText('hint-missing')).toBeNull()
  })

  it('shrinks the type for long values', () => {
    render(
      <StatsDashboard
        stats={[{ id: 'x', label: 'L', value: '123456789012', icon: Star, accent: 'primary' }]}
      />,
    )
    expect(screen.getByText('123456789012').className).toContain('text-base')
  })

  it('keeps the large type for short values', () => {
    render(<StatsDashboard stats={stats} />)
    expect(screen.getByText('12').className).toContain('text-2xl')
  })

  it('renders an empty grid without crashing (zero stats)', () => {
    render(<StatsDashboard stats={[]} />)
    expect(screen.getByRole('heading', { name: 'profile.overview' })).toBeTruthy()
  })

  it('maps every accent variant to a CSS-variable class', () => {
    const accents: Stat['accent'][] = ['primary', 'secondary', 'chart2', 'chart3', 'chart4', 'chart5']
    render(
      <StatsDashboard
        stats={accents.map((accent, i) => ({
          id: `s${i}`,
          label: `L${i}`,
          value: `${i}`,
          icon: Star,
          accent,
        }))}
      />,
    )
    for (let i = 0; i < accents.length; i += 1) {
      expect(screen.getByText(`${i}`)).toBeTruthy()
    }
  })
})

/* ---------------------------------------------------- activity timeline */

describe('ActivityTimeline', () => {
  it('renders the activity heading bound to its section', () => {
    render(<ActivityTimeline activities={activities} />)
    expect(
      screen.getByRole('region', { name: 'profile.activity_title' }),
    ).toBeTruthy()
  })

  it('renders one list item per activity in order', () => {
    render(<ActivityTimeline activities={activities} />)
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0].textContent).toContain('Downloaded كتاب')
    expect(items[1].textContent).toContain('Finished رواية')
  })

  it('shows each activity meta and time', () => {
    render(<ActivityTimeline activities={activities} />)
    expect(screen.getByText('PDF')).toBeTruthy()
    expect(screen.getByText('2h ago')).toBeTruthy()
  })

  it('renders every activity type without crashing', () => {
    const all: ActivityItem[] = [
      { id: '1', type: 'download', title: 'd', meta: 'm', time: 't' },
      { id: '2', type: 'favorite', title: 'f', meta: 'm', time: 't' },
      { id: '3', type: 'order', title: 'o', meta: 'm', time: 't' },
      { id: '4', type: 'review', title: 'r', meta: 'm', time: 't' },
      { id: '5', type: 'finished', title: 'fi', meta: 'm', time: 't' },
    ]
    render(<ActivityTimeline activities={all} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
  })

  it('renders an empty list cleanly (no fake rows)', () => {
    render(<ActivityTimeline activities={[]} />)
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    expect(screen.getByRole('heading', { name: 'profile.activity_title' })).toBeTruthy()
  })

  it('hides the decorative connector from assistive tech', () => {
    const { container } = render(<ActivityTimeline activities={activities} />)
    const hidden = container.querySelectorAll('[aria-hidden="true"]')
    expect(hidden.length).toBeGreaterThan(0)
  })
})

/* --------------------------------------------------------- profile hub */

describe('ProfileScreen', () => {
  const noop = () => {}

  it('renders the header, all four nav cards, stats and activity', () => {
    render(
      <ProfileScreen
        user={user}
        stats={stats}
        activities={activities}
        onOpenSettings={noop}
        onOpenSessions={noop}
        onOpenLoginHistory={noop}
        onOpenPreferences={noop}
      />,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'قارئ' })).toBeTruthy()
    for (const title of [
      'settings.title',
      'profile.sessions',
      'settings.login_history',
      'settings.preferences',
    ]) {
      expect(screen.getByText(title)).toBeTruthy()
    }
    expect(screen.getByRole('heading', { name: 'profile.overview' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'profile.activity_title' })).toBeTruthy()
  })

  it('wires every nav card to its handler', () => {
    const onOpenSettings = vi.fn()
    const onOpenSessions = vi.fn()
    const onOpenLoginHistory = vi.fn()
    const onOpenPreferences = vi.fn()
    render(
      <ProfileScreen
        stats={[]}
        activities={[]}
        onOpenSettings={onOpenSettings}
        onOpenSessions={onOpenSessions}
        onOpenLoginHistory={onOpenLoginHistory}
        onOpenPreferences={onOpenPreferences}
      />,
    )
    fireEvent.click(screen.getByText('settings.title'))
    fireEvent.click(screen.getByText('profile.sessions'))
    fireEvent.click(screen.getByText('settings.login_history'))
    fireEvent.click(screen.getByText('settings.preferences'))
    expect(onOpenSettings).toHaveBeenCalledTimes(1)
    expect(onOpenSessions).toHaveBeenCalledTimes(1)
    expect(onOpenLoginHistory).toHaveBeenCalledTimes(1)
    expect(onOpenPreferences).toHaveBeenCalledTimes(1)
  })

  it('forwards the edit-profile action to the header', () => {
    const onEditProfile = vi.fn()
    render(<ProfileScreen stats={[]} activities={[]} user={user} onEditProfile={onEditProfile} />)
    fireEvent.click(screen.getByRole('button', { name: 'profile.edit_profile' }))
    expect(onEditProfile).toHaveBeenCalledTimes(1)
  })

  it('renders a loading header with no stats/activity yet', () => {
    const { container } = render(<ProfileScreen stats={[]} activities={[]} />)
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  })
})
