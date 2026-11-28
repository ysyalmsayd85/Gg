import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

const repoRoot = `${process.cwd()}/`

const swSource = readFileSync(`${repoRoot}public/sw.js`, 'utf8')
const pageSource = readFileSync(`${repoRoot}lib/db/indexed-db.ts`, 'utf8')

const swDbVersion = swSource.match(/const SW_DB_VERSION\s*=\s*(\d+)/)?.[1]
const pageDbVersion = pageSource.match(/const DB_VERSION\s*=\s*(\d+)/)?.[1]

describe('D12 — SW/DB schema-version lockstep', () => {
  it('public/sw.js declares a SW_DB_VERSION', () => {
    expect(swDbVersion).toBeDefined()
  })

  it('lib/db/indexed-db.ts declares a DB_VERSION', () => {
    expect(pageDbVersion).toBeDefined()
  })

  it('the service worker and the page open the same IndexedDB schema version', () => {
    expect(swDbVersion).toBe(pageDbVersion)
  })
})