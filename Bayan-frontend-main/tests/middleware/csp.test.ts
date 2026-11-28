import { describe, it, expect } from 'vitest'
import { buildCspHeader } from '@/middleware'

describe('buildCspHeader (H-3 / Stage 5.9)', () => {
  it('includes the mandatory H-3 directives', () => {
    const csp = buildCspHeader('abc123')
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("script-src 'self' 'nonce-abc123'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("frame-ancestors 'none'")
  })

  it('keeps the automatic mixed-content upgrade in force', () => {
    const csp = buildCspHeader('n')
    expect(csp).toContain('upgrade-insecure-requests')
  })

  it('Stage 5.9: never uses the deprecated block-all-mixed-content directive', () => {
    const csp = buildCspHeader('n')
    expect(csp).not.toContain('block-all-mixed-content')
  })

  it('does not leak unsafe-inline into script-src (nonce replaces it)', () => {
    const csp = buildCspHeader('n')
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/)
  })

  it('F1: production keeps script-src free of unsafe-eval', () => {
    const prev = process.env.NEXT_PUBLIC_ENV
    delete process.env.NEXT_PUBLIC_ENV
    try {
      const csp = buildCspHeader('n')
      expect(csp).not.toMatch(/script-src[^;]*'unsafe-eval'/)
      expect(csp).not.toContain('ws://localhost:3000')
      expect(csp).not.toContain('ws://127.0.0.1:3000')
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_ENV
      else process.env.NEXT_PUBLIC_ENV = prev
    }
  })

  it('F1: development adds unsafe-eval + dev-server ws hosts for Fast Refresh', () => {
    const prev = process.env.NEXT_PUBLIC_ENV
    process.env.NEXT_PUBLIC_ENV = 'development'
    try {
      const csp = buildCspHeader('n')
      expect(csp).toMatch(/script-src[^;]*'unsafe-eval'/)
      expect(csp).toContain('ws://localhost:3000')
      expect(csp).toContain('ws://127.0.0.1:3000')
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_ENV
      else process.env.NEXT_PUBLIC_ENV = prev
    }
  })
})