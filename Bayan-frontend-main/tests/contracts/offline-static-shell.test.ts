import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

const repoRoot = `${process.cwd()}/`

const offlineHtml = readFileSync(`${repoRoot}public/offline.html`, 'utf8')

describe('offline static shell — CSP-safe (no inline script)', () => {
  it('offline.html loads its runtime from the external public/offline.js', () => {
    expect(offlineHtml).toMatch(/<script[^>]+src=["']\/offline\.js["'][^>]*>/)
  })

  it('offline.html contains no inline <script> body', () => {
    expect(offlineHtml.match(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/)).toBeNull()
  })

  it('offline.html contains no inline on* event handler attributes', () => {
    expect(offlineHtml.match(/\son(?:click|change|load|error|submit|input)\s*=/)).toBeNull()
  })

  it('public/offline.js exists alongside the shell', () => {
    const { existsSync } = require('node:fs')
    expect(existsSync(`${repoRoot}public/offline.js`)).toBe(true)
  })
})