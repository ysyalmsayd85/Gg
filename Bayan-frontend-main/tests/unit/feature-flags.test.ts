import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'

// FP-8 task 1: flags are explicit-enable (`=== 'true'`); an unset or
// non-boolean var falls back to the documented default. This test pins the
// default table so a backend-gated flag can never turn on silently again.
describe('feature-flags', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  async function freshModule() {
    return await import('@/lib/feature-flags')
  }

  function readSource(): string {
    // import.meta.url is not a file: URL under this runner; resolve from cwd.
    return readFileSync('lib/feature-flags.ts', 'utf8')
  }

  /** Source with comments removed, so prose about the bug can't trip the guard. */
  function readCode(): string {
    return readSource()
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^[ \t]*\/\/.*$/gm, '')
  }

  it('defaults shipped features to ON when env vars are unset', async () => {
    const { FEATURE_FLAGS } = await freshModule()
    expect(FEATURE_FLAGS.LIBRARY).toBe(true)
    expect(FEATURE_FLAGS.READER).toBe(true)
    expect(FEATURE_FLAGS.REVIEWS).toBe(true)
    expect(FEATURE_FLAGS.NOTIFICATIONS).toBe(true)
    expect(FEATURE_FLAGS.DISCOVER_API).toBe(true)
    expect(FEATURE_FLAGS.PROFILE_EXTENDED).toBe(true)
    expect(FEATURE_FLAGS.ADMIN_EXTENDED).toBe(true)
    expect(FEATURE_FLAGS.CHAT).toBe(true)
    expect(FEATURE_FLAGS.BILLING).toBe(true)
    expect(FEATURE_FLAGS.GAMIFICATION).toBe(true)
    expect(FEATURE_FLAGS.SELF_PUBLISHING).toBe(true)
  })

  it('defaults the settings flags to ON (so every user sees those rows)', async () => {
    const { FEATURE_FLAGS } = await freshModule()
    expect(FEATURE_FLAGS.FAV_CATEGORIES).toBe(true)
    expect(FEATURE_FLAGS.PRIVACY_SETTINGS).toBe(true)
    expect(FEATURE_FLAGS.READING_HISTORY).toBe(true)
  })

  it('defaults backend-gated flags to OFF when env vars are unset', async () => {
    const { FEATURE_FLAGS } = await freshModule()
    expect(FEATURE_FLAGS.HIGHLIGHTS).toBe(false)
    expect(FEATURE_FLAGS.READING_PROGRESS_SYNC).toBe(false)
    expect(FEATURE_FLAGS.AUTH_MAGIC_LINK).toBe(false)
  })

  it('isFeatureEnabled returns true for a default-on flag', async () => {
    const { isFeatureEnabled } = await freshModule()
    expect(isFeatureEnabled('LIBRARY')).toBe(true)
  })

  it('explicit "false" disables a default-on flag', async () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_LIBRARY', 'false')
    const { isFeatureEnabled } = await freshModule()
    expect(isFeatureEnabled('LIBRARY')).toBe(false)
  })

  it('explicit "true" enables a default-off flag', async () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_HIGHLIGHTS', 'true')
    const { isFeatureEnabled } = await freshModule()
    expect(isFeatureEnabled('HIGHLIGHTS')).toBe(true)
  })

  it('a non-boolean env value keeps the documented default (no silent enable)', async () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_READING_PROGRESS_SYNC', '1')
    vi.stubEnv('NEXT_PUBLIC_FEATURE_HIGHLIGHTS', 'yes')
    const { isFeatureEnabled } = await freshModule()
    expect(isFeatureEnabled('READING_PROGRESS_SYNC')).toBe(false)
    expect(isFeatureEnabled('HIGHLIGHTS')).toBe(false)
  })

  it('empty-string env behaves like unset (default applies)', async () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_LIBRARY', '')
    const { isFeatureEnabled } = await freshModule()
    expect(isFeatureEnabled('LIBRARY')).toBe(true)
  })

  it('a setting flag can be turned off explicitly', async () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_FAV_CATEGORIES', 'false')
    const { isFeatureEnabled } = await freshModule()
    expect(isFeatureEnabled('FAV_CATEGORIES')).toBe(false)
  })

  // Phase 5 / G8-FF: the resolver used to read `process.env[def.env]`, a
  // dynamic lookup Next.js cannot inline into the client bundle. In the browser
  // that always evaluated to undefined, so every flag fell back to its default
  // and no deployment could override one — the default-OFF flags were
  // unreachable regardless of the env value. This test pins the source to the
  // static form so the regression can't come back silently.
  it('reads env statically so Next can inline it for the client', () => {
    const code = readCode()
    expect(code).not.toMatch(/process\.env\[/)
    for (const name of Object.keys(process.env)) {
      if (name.startsWith('NEXT_PUBLIC_FEATURE_')) {
        expect(code).toContain(`process.env.${name}`)
      }
    }
  })

  it('every flag in the table has a static env read', () => {
    const src = readSource()
    const declared = [...src.matchAll(/env:\s*'(NEXT_PUBLIC_FEATURE_\w+)'/g)].map((m) => m[1])
    expect(declared.length).toBeGreaterThan(0)
    for (const name of new Set(declared)) {
      expect(src, `missing static read for ${name}`).toContain(`  ${name}: process.env.${name},`)
    }
  })
})