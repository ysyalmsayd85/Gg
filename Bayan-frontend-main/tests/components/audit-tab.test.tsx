import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

import { fireEvent, render, screen, within } from '@testing-library/react'
import { AuditTab } from '@/components/admin/tabs/audit-tab'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? `${key}:${JSON.stringify(params)}` : key

const events = [
  { id: 'aaaaaaaaaaaaaaaaaaaaaaaa', action: 'user.ban', actor_id: 7, actor_name: 'root', timestamp: '2026-01-01T00:00:00Z' },
  { id: 'bbbbbbbbbbbbbbbbbbbbbbbb', action: 'role.assign', actor_id: 8, actor_name: 'auditor', timestamp: '2026-01-02T00:00:00Z' },
  { id: 'cccccccccccccccccccccccc', action: 'book.delete', actor_id: null, timestamp: '2026-01-03T00:00:00Z' },
]

describe('AuditTab filters', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders every event when no filter is applied', () => {
    render(<AuditTab events={events as any} loading={false} t={t as any} language="en" />)
    expect(screen.getByText('user.ban')).toBeInTheDocument()
    expect(screen.getByText('role.assign')).toBeInTheDocument()
    expect(screen.getByText('book.delete')).toBeInTheDocument()
  })

  it('filters by action, case-insensitively', () => {
    render(<AuditTab events={events as any} loading={false} t={t as any} language="en" />)
    fireEvent.change(screen.getByLabelText('admin.audit_filter_action'), { target: { value: 'BAN' } })
    expect(screen.getByText('user.ban')).toBeInTheDocument()
    expect(screen.queryByText('role.assign')).not.toBeInTheDocument()
  })

  it('filters by actor, including the implicit system actor', () => {
    render(<AuditTab events={events as any} loading={false} t={t as any} language="en" />)
    fireEvent.change(screen.getByLabelText('admin.audit_filter_actor'), { target: { value: 'auditor' } })
    expect(screen.getByText('role.assign')).toBeInTheDocument()
    expect(screen.queryByText('user.ban')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('admin.audit_filter_actor'), { target: { value: 'system' } })
    expect(screen.getByText('book.delete')).toBeInTheDocument()
  })

  it('combines action and actor filters', () => {
    render(<AuditTab events={events as any} loading={false} t={t as any} language="en" />)
    fireEvent.change(screen.getByLabelText('admin.audit_filter_action'), { target: { value: 'role' } })
    fireEvent.change(screen.getByLabelText('admin.audit_filter_actor'), { target: { value: 'root' } })
    expect(screen.queryByText('role.assign')).not.toBeInTheDocument()
  })

  it('shows a no-match state and a clear-filters affordance', () => {
    render(<AuditTab events={events as any} loading={false} t={t as any} language="en" />)
    fireEvent.change(screen.getByLabelText('admin.audit_filter_action'), { target: { value: 'nothing-matches' } })
    expect(screen.getByText('admin.audit_no_matches_title')).toBeInTheDocument()
    expect(screen.queryByText('user.ban')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /admin\.audit_clear_filters/ }))
    expect(screen.getByText('user.ban')).toBeInTheDocument()
  })

  it('keeps the empty-log state distinct from the filtered-empty state', () => {
    const { unmount } = render(<AuditTab events={[]} loading={false} t={t as any} language="en" />)
    expect(screen.getByText('admin.audit_empty_title')).toBeInTheDocument()
    expect(screen.queryByText('admin.audit_no_matches_title')).not.toBeInTheDocument()
    unmount()

    render(<AuditTab events={events as any} loading={false} t={t as any} language="en" />)
    fireEvent.change(screen.getByLabelText('admin.audit_filter_action'), { target: { value: 'zzz' } })
    expect(screen.queryByText('admin.audit_empty_title')).not.toBeInTheDocument()
    expect(screen.getByText('admin.audit_no_matches_title')).toBeInTheDocument()
  })

  it('reports the filtered count', () => {
    render(<AuditTab events={events as any} loading={false} t={t as any} language="en" />)
    const status = screen.getByText(/^admin\.audit_filter_results/)
    expect(status).toHaveAttribute('aria-live', 'polite')
    fireEvent.change(screen.getByLabelText('admin.audit_filter_action'), { target: { value: 'book' } })
    const table = screen.getByRole('table')
    expect(within(table).getAllByRole('row')).toHaveLength(2) // header + 1 match
  })
})