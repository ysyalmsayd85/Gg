import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { RolesTab } from '@/components/admin/roles-tab'
import type { RbacRole } from '@/lib/api/rbac'
import type { AdminPermission } from '@/lib/api/admin-system-extended'

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), message: vi.fn() },
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: translate,
    direction: 'ltr',
    language: 'en',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const roles: RbacRole[] = [
  { id: 1, name: 'Super Admin', slug: 'super_admin', description: 'Full system access' },
  { id: 4, name: 'Uploader', slug: 'uploader', description: 'Upload & ingest books' },
  { id: 5, name: 'User', slug: 'user', description: 'Regular reader' },
]

const users = [
  { id: 7, name: 'Amina', email: 'amina@example.com', is_admin: false },
  { id: 8, name: 'Bilal', email: 'bilal@example.com', is_admin: true },
]

/** Echo the key, and the params, so assertions name the exact string shown. */
function translate(key: string, params?: Record<string, string | number>): string {
  return params ? `${key}:${JSON.stringify(params)}` : key
}

const mockListRoles = vi.fn()
const mockAssignRole = vi.fn()
const mockRevokeRole = vi.fn()
const mockListMyPermissions = vi.fn()
const mockGetUsers = vi.fn()
const mockGetAdminPermissions = vi.fn()

vi.mock('@/lib/api/rbac', () => ({
  rbacApi: {
    listRoles: (...a: any[]) => mockListRoles(...a),
    assignRole: (...a: any[]) => mockAssignRole(...a),
    revokeRole: (...a: any[]) => mockRevokeRole(...a),
    listMyPermissions: (...a: any[]) => mockListMyPermissions(...a),
  },
}))

vi.mock('@/lib/api/admin', () => ({
  adminApi: { getUsers: (...a: any[]) => mockGetUsers(...a) },
}))

vi.mock('@/lib/api/admin-system-extended', () => ({
  adminSystemExtApi: { getAdminPermissions: (...a: any[]) => mockGetAdminPermissions(...a) },
}))

const { toast } = await import('sonner')

/**
 * A fake role server. `assignRole`/`revokeRole` mutate its state and
 * `getAdminPermissions` reports it, so a read-back only shows a role if the
 * write actually landed — which is exactly what D1 has to prove.
 */
let server: Record<number, string[]>
let readFails: boolean
let readCount: number

function readBack(): AdminPermission[] {
  return Object.entries(server).map(([userId, slugs]) => ({
    user_id: userId,
    name: users.find((u) => u.id === Number(userId))?.name ?? '',
    email: users.find((u) => u.id === Number(userId))?.email ?? '',
    roles: slugs.map((slug) => {
      const role = roles.find((r) => r.slug === slug)!
      return { id: String(role.id), name: role.name, slug: role.slug }
    }),
    permissions: [],
  }))
}

function rowFor(email: string): HTMLElement {
  return screen.getByText(email).closest('tr')!
}

async function renderTab() {
  render(<RolesTab t={translate as never} />)
  await screen.findByRole('table')
}

async function openPickerFor(name: string): Promise<HTMLSelectElement> {
  fireEvent.click(screen.getByRole('button', { name: `admin.roles_add_named:{"name":"${name}"}` }))
  const dialog = await screen.findByRole('dialog')
  return within(dialog).getByLabelText('admin.roles_select_role') as HTMLSelectElement
}

function pickerConfirm(): HTMLElement {
  return within(screen.getByRole('dialog')).getByRole('button', { name: 'admin.roles_assign' })
}

async function assignThroughPicker(userName: string, roleId: number) {
  const select = await openPickerFor(userName)
  fireEvent.change(select, { target: { value: String(roleId) } })
  fireEvent.click(pickerConfirm())
}

describe('RolesTab', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    server = { 7: ['uploader'] }
    readFails = false
    readCount = 0

    mockListRoles.mockResolvedValue(roles)
    mockListMyPermissions.mockResolvedValue(['books:read'])
    mockGetUsers.mockResolvedValue({ users })
    mockGetAdminPermissions.mockImplementation(async () => {
      readCount += 1
      if (readFails) throw new Error('503 Service Unavailable')
      return readBack()
    })
    mockAssignRole.mockImplementation(async (userId: string, roleId: number) => {
      const slug = roles.find((r) => r.id === roleId)!.slug
      const held = (server[Number(userId)] ??= [])
      if (held.includes(slug)) return false
      held.push(slug)
      return true
    })
    mockRevokeRole.mockImplementation(async (userId: string, roleId: number) => {
      const slug = roles.find((r) => r.id === roleId)!.slug
      const held = server[Number(userId)] ?? []
      server[Number(userId)] = held.filter((s) => s !== slug)
      return true
    })
  })

  it('renders assignments from the server, not from local state', async () => {
    await renderTab()
    expect(readCount).toBe(1)
    expect(rowFor('amina@example.com').textContent).toContain('uploader')
    expect(rowFor('amina@example.com').textContent).not.toContain('super_admin')
    // A user the server reports as holding nothing must say so, not render blank.
    expect(rowFor('bilal@example.com').textContent).toContain('admin.roles_no_roles')
  })

  // D1 regression: the per-row "+" used to grant the first role in the
  // catalogue — `super_admin` — without showing the admin a choice.
  it('never assigns without an explicit role choice', async () => {
    await renderTab()
    fireEvent.click(
      screen.getByRole('button', { name: 'admin.roles_add_named:{"name":"Amina"}' }),
    )

    // The picker opens with nothing selected, so confirming is impossible.
    expect(pickerConfirm()).toBeDisabled()
    expect(mockAssignRole).not.toHaveBeenCalled()

    const dialog = screen.getByRole('dialog')
    const select = within(dialog).getByLabelText('admin.roles_select_role') as HTMLSelectElement
    expect(select.value).toBe('')
    // Already-held roles are not offered, and `super_admin` is not preselected.
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual([
      'admin.roles_choose_role',
      'super_admin',
      'user',
    ])

    fireEvent.change(select, { target: { value: '5' } })
    await waitFor(() => expect(pickerConfirm()).not.toBeDisabled())
    fireEvent.click(pickerConfirm())

    await waitFor(() => expect(mockAssignRole).toHaveBeenCalledWith('7', 5))
    // Never the fallback "first role in the catalogue".
    expect(mockAssignRole).not.toHaveBeenCalledWith('7', 1)
  })

  it('reads the assignment back from the server after a grant', async () => {
    await renderTab()
    await assignThroughPicker('Amina', 5)

    await waitFor(() => {
      expect(rowFor('amina@example.com').textContent).toContain('user')
    })
    // Initial load + one verification read after the write.
    expect(readCount).toBe(2)
    expect(toast.success).toHaveBeenCalledWith('admin.roles_assign_success')
  })

  it('shows the granted role only because the server confirmed it', async () => {
    await renderTab()
    // The write endpoint returns success but nothing is actually persisted —
    // exactly the case local mirroring would render as a lie.
    mockAssignRole.mockResolvedValue(true)
    mockGetAdminPermissions.mockImplementation(async () => {
      readCount += 1
      return readBack()
    })

    await assignThroughPicker('Amina', 5)
    await waitFor(() => expect(readCount).toBe(2))
    expect(rowFor('amina@example.com').textContent).not.toContain('user')
  })

  it('does not claim success when the post-write read-back fails', async () => {
    await renderTab()
    readFails = true

    await assignThroughPicker('Amina', 5)

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('admin.roles_load_error')
    })
    expect(toast.success).not.toHaveBeenCalled()
    // The banner tells the admin the table may be stale. Queried by text: while
    // the picker is open the page behind it is inert/aria-hidden by design.
    expect((await screen.findByText('admin.roles_load_error')).className).toContain('destructive')
  })

  it('surfaces a read-back failure on first load and blocks granting', async () => {
    readFails = true
    render(<RolesTab t={translate as never} />)

    expect((await screen.findByRole('alert')).textContent).toBe('admin.roles_load_error')
    // Nothing may be granted while the true state is unknown: an empty table
    // is not evidence that the user holds no roles.
    expect(
      screen.getByRole('button', { name: 'admin.roles_add_named:{"name":"Amina"}' }),
    ).toBeDisabled()
    expect(quickAssignButton()).toBeDisabled()
  })

  it('revokes a role and verifies the result server-side', async () => {
    await renderTab()
    fireEvent.click(
      screen.getByRole('button', {
        name: 'admin.roles_revoke_named:{"name":"Amina","role":"uploader"}',
      }),
    )

    await waitFor(() => {
      expect(rowFor('amina@example.com').textContent).toContain('admin.roles_no_roles')
    })
    expect(mockRevokeRole).toHaveBeenCalledWith('7', 4)
    expect(readCount).toBe(2)
    expect(toast.success).toHaveBeenCalledWith('admin.roles_revoke_success')
  })

  it('reports an assign failure and leaves the picker open for a retry', async () => {
    await renderTab()
    mockAssignRole.mockRejectedValue(new Error('409 Conflict'))

    await assignThroughPicker('Amina', 5)

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('admin.roles_assign_error')
    })
    // No verification read is attempted when the write itself failed.
    expect(readCount).toBe(1)
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('still renders roles, users and permissions when only the read-back fails', async () => {
    readFails = true
    await renderTab()
    // The role catalogue is a separate endpoint and must not be lost.
    expect(screen.getByText('Full system access')).toBeTruthy()
    expect(screen.getByText('books:read')).toBeTruthy()
    expect(screen.getByText('amina@example.com')).toBeTruthy()
  })
})

/** The quick-assign button lives outside the picker dialog. */
function quickAssignButton(): HTMLElement {
  return screen.getByRole('button', { name: 'admin.roles_assign' })
}