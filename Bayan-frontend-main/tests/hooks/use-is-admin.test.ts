import { describe, it, expect } from 'vitest'
import { checkIsAdmin } from '@/lib/hooks/use-is-admin'

describe('checkIsAdmin', () => {
  it('detects admin role name', () => {
    expect(checkIsAdmin(['admin'])).toBe(true)
  })

  it('detects super_admin role name', () => {
    expect(checkIsAdmin(['super_admin'])).toBe(true)
  })

  it('detects admin.* permission prefix', () => {
    expect(checkIsAdmin(['admin.users', 'books:read'])).toBe(true)
  })

  it('detects CAN_ permission prefix', () => {
    expect(checkIsAdmin(['CAN_MANAGE_USERS', 'books:read'])).toBe(true)
  })

  it('detects :admin permission suffix', () => {
    expect(checkIsAdmin(['users:admin', 'books:read'])).toBe(true)
  })

  it('detects :manage permission suffix', () => {
    expect(checkIsAdmin(['users:manage', 'books:read'])).toBe(true)
  })

  it('rejects regular user permissions', () => {
    expect(checkIsAdmin(['books:read', 'books:write'])).toBe(false)
  })

  it('returns false for empty array', () => {
    expect(checkIsAdmin([])).toBe(false)
  })
})
