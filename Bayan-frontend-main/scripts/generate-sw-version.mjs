#!/usr/bin/env node
/* eslint-disable no-console */

import { writeFileSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')

function getGitHash() {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf-8' }).trim()
  } catch {
    return '0000000'
  }
}

// D12: the service worker and the offline page share the same 'bayan-library'
// IndexedDB as the main app. SW_DB_VERSION (public/sw.js) MUST stay in lockstep
// with DB_VERSION (lib/db/indexed-db.ts) — if they drift, one side re-runs the
// upgrade handler over a schema the other already bumped, or opens the DB at a
// version below the current one and throws VersionError. Fail the build loudly
// instead of shipping that drift.
const swDbVersion = readFileSync(join(ROOT, 'public', 'sw.js'), 'utf8').match(
  /const SW_DB_VERSION\s*=\s*(\d+)/,
)?.[1]
const pageDbVersion = readFileSync(
  join(ROOT, 'lib', 'db', 'indexed-db.ts'),
  'utf8',
).match(/const DB_VERSION\s*=\s*(\d+)/)?.[1]

if (!swDbVersion || !pageDbVersion || swDbVersion !== pageDbVersion) {
  console.error(
    `  ✗ D12 SW/DB version-lockstep VIOLATION: public/sw.js SW_DB_VERSION=${swDbVersion} vs lib/db/indexed-db.ts DB_VERSION=${pageDbVersion}. They must match.`,
  )
  process.exit(1)
}

const hash = getGitHash()
const date = new Date().toISOString().split('T')[0]
const version = `bayan-${date}-${hash}`

const content = `self.CACHE_VERSION = '${version}'\n`

writeFileSync(join(ROOT, 'public', 'sw-version.js'), content)
console.log(`  ✓ sw-version.js generated (${version})`)
