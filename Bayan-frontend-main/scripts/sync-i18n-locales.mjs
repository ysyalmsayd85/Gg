#!/usr/bin/env node
/* eslint-disable no-console */

/**
 * sync-i18n-locales.mjs
 *
 * Syncs all non-English locale JSON files with en.json (the reference).
 * For each key present in en.json but missing in the target locale, the
 * English value is used as a fallback placeholder.
 *
 * Usage:
 *   node scripts/sync-i18n-locales.mjs
 */

import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const I18N_DIR = join(ROOT, 'lib', 'i18n')

function deepMerge(target, source) {
  const result = { ...target }
  for (const [k, v] of Object.entries(source)) {
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      result[k] = deepMerge(result[k] || {}, v)
    } else if (!(k in result)) {
      result[k] = v
    }
  }
  return result
}

function main() {
  const enPath = join(I18N_DIR, 'en.json')
  const en = JSON.parse(readFileSync(enPath, 'utf-8'))

  const locales = readdirSync(I18N_DIR)
    .filter((f) => f.endsWith('.json') && f !== 'en.json')
    .map((f) => f.replace('.json', ''))

  for (const code of locales) {
    const filePath = join(I18N_DIR, `${code}.json`)
    const current = JSON.parse(readFileSync(filePath, 'utf-8'))
    const merged = deepMerge(current, en)
    writeFileSync(filePath, JSON.stringify(merged, null, 2) + '\n')
    const added = countAddedKeys(current, merged)
    console.log(`  \u2713 ${code}: synced (${added} keys added)`)
  }

  console.log('\n\u2713 All locales synced with en.json')
}

function countAddedKeys(before, after) {
  const beforeKeys = new Set()
  function walk(obj, prefix) {
    for (const [k, v] of Object.entries(obj)) {
      const path = prefix ? `${prefix}.${k}` : k
      if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
        walk(v, path)
      } else {
        beforeKeys.add(path)
      }
    }
  }
  walk(before, '')
  const afterKeys = new Set()
  walk(after, '')
  return [...afterKeys].filter((k) => !beforeKeys.has(k)).length
}

main()
