#!/usr/bin/env node
/* eslint-disable no-console */

/**
 * prune-i18n-dead-keys.mjs
 *
 * Removes translation keys from locale JSON files that are not referenced
 * in any source code (via t('...') calls). Skips en.json (the reference).
 *
 * Usage:
 *   node scripts/prune-i18n-dead-keys.mjs [--dry-run]
 */

import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const I18N_DIR = join(ROOT, 'lib', 'i18n')
const SRC_DIRS = ['app', 'components', 'lib']

const dryRun = process.argv.includes('--dry-run')

function collectKeysFromSource() {
  const keys = new Set()
  const tRegex = /\bt\(['"]([a-z_][\w.]+)['"]\)/g

  function walk(dir) {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const full = join(dir, entry.name)
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
        walk(full)
      } else if (entry.isFile() && /\.(tsx?|jsx?)$/.test(entry.name)) {
        const content = readFileSync(full, 'utf-8')
        let match
        while ((match = tRegex.exec(content)) !== null) {
          keys.add(match[1])
        }
      }
    }
  }

  for (const d of SRC_DIRS) {
    walk(join(ROOT, d))
  }

  return keys
}

function flattenKeys(obj, prefix) {
  prefix = prefix || ''
  const result = new Set()
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      const nested = flattenKeys(v, path)
      for (const n of nested) result.add(n)
    } else {
      result.add(path)
    }
  }
  return result
}

function removeUnusedKeys(obj, usedKeys, prefix) {
  prefix = prefix || ''
  const result = {}
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      const cleaned = removeUnusedKeys(v, usedKeys, path)
      if (Object.keys(cleaned).length > 0) {
        result[k] = cleaned
      }
    } else if (usedKeys.has(path)) {
      result[k] = v
    }
  }
  return result
}

function main() {
  const usedKeys = collectKeysFromSource()
  console.log(`Source references ${usedKeys.size} unique keys`)

  const localeFiles = readdirSync(I18N_DIR)
    .filter((f) => f.endsWith('.json') && f !== 'en.json')
    .map((f) => f.replace('.json', ''))

  let totalPruned = 0

  for (const code of localeFiles) {
    const filePath = join(I18N_DIR, `${code}.json`)
    const raw = JSON.parse(readFileSync(filePath, 'utf-8'))
    const allKeys = flattenKeys(raw)
    const deadKeys = [...allKeys].filter((k) => !usedKeys.has(k))

    if (deadKeys.length === 0) {
      console.log(`  ✓ ${code}: no dead keys`)
      continue
    }

    const cleaned = removeUnusedKeys(raw, usedKeys)
    const newKeys = flattenKeys(cleaned)
    const pruned = allKeys.size - newKeys.size
    totalPruned += pruned

    if (dryRun) {
      console.log(`  ${code}: would prune ${pruned} dead keys (${allKeys.size} → ${newKeys.size})`)
    } else {
      writeFileSync(filePath, JSON.stringify(cleaned, null, 2) + '\n')
      console.log(`  ✓ ${code}: pruned ${pruned} dead keys (${allKeys.size} → ${newKeys.size})`)
    }
  }

  console.log(`\n${dryRun ? 'Would prune' : 'Pruned'} ${totalPruned} total dead keys across ${localeFiles.length} locales`)
}

main()
