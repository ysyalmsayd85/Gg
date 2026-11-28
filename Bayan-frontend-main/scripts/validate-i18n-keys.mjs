#!/usr/bin/env node
/* eslint-disable no-console */

/**
 * validate-i18n-keys.mjs
 *
 * Extracts all `t('...')` / `t("...")` translation keys used in the
 * frontend source code and checks that every key exists in every locale
 * JSON file under lib/i18n/.
 *
 * In addition it runs a QUALITY check (Phase 3.1 of the fix plan): a locale
 * must not be a literal copy of another locale. If more than
 * I18N_QUALITY_THRESHOLD (default 0.15 = 15%) of a locale's non-empty leaf
 * values are byte-identical to the same key in another locale, the run fails.
 * This catches locales that were scaffolded with English (or other-locale)
 * placeholder values and still pass the key-existence check.
 *
 * Usage:
 *   node scripts/validate-i18n-keys.mjs
 *
 * Exit code:
 *   0 — all keys present in all locales, no literal-copy locale detected
 *   1 — missing keys or a locale that is a literal copy found
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { env } from 'node:process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const I18N_DIR = join(ROOT, 'lib', 'i18n')
const SRC_DIRS = ['app', 'components', 'lib']

/**
 * Collect all t('...') and t("...") keys from source files.
 */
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

/**
 * Load a locale JSON file by its language code, returning a flat
 * `Map<keyPath, trimmedValue>` plus the raw nested object.
 */
function loadLocale(code) {
  const filePath = join(I18N_DIR, `${code}.json`)
  if (!existsSync(filePath)) return null
  const raw = JSON.parse(readFileSync(filePath, 'utf-8'))
  const flat = new Map()
  function walk(obj, prefix) {
    for (const [k, v] of Object.entries(obj)) {
      const path = prefix ? `${prefix}.${k}` : k
      if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
        walk(v, path)
      } else {
        // A key that itself contains a dot is a legacy pre-flattened duplicate
        // (e.g. settings.accessibility.enabled). The app resolves keys by
        // walking nested objects, so a nested value must win over such a
        // duplicate whenever both exist.
        if (k.includes('.') && flat.has(path)) continue
        flat.set(path, typeof v === 'string' ? v.trim() : String(v))
      }
    }
  }
  walk(raw, '')
  return { flat, raw }
}

/**
 * Treat pure-format strings (e.g. "{{value}}%", urls, numbers, codes) as
 * non-translatable so they are ignored by the literal-copy heuristic.
 * Returns false when a value contains an actual letter of any script.
 */
function hasReadableText(value) {
  return /\p{L}/u.test(value.replace(/\{\{[^}]+\}\}/g, ' '))
}

/**
 * Quality pass: flag any locale whose non-empty leaf values are literal
 * copies of another locale's values (i.e. someone scaffolded it with the
 * English — or another locale's — JSON as placeholders).
 */
function runQualityCheck(locales) {
  console.log('\nQuality check — literal copy detection (per-key identical values):')

  const threshold = parseFloat(env.I18N_QUALITY_THRESHOLD || '0.15')
  let allOk = true

  for (const [code, locale] of locales) {
    // Compare against every other locale's matching key.
    for (const [otherCode, otherLocale] of locales) {
      if (otherCode === code) continue

      let identical = 0
      let readable = 0
      for (const [key, value] of locale.flat) {
        const other = otherLocale.flat.get(key)
        if (other === undefined || other === '') continue
        if (!hasReadableText(other)) continue
        readable += 1
        if (value === other) identical += 1
      }

      if (readable === 0) continue

      const ratio = identical / readable
      const pct = (ratio * 100).toFixed(1)
      if (ratio > threshold) {
        console.error(
          `  \u2717 ${code}: ${identical}/${readable} readable values (${pct}%) are literal copies of ${otherCode}.json (threshold ${(threshold * 100).toFixed(1)}%). Translate this locale or lower I18N_QUALITY_THRESHOLD.`,
        )
        allOk = false
      } else {
        console.log(
          `  \u2713 ${code} vs ${otherCode}: only ${identical}/${readable} (${pct}%) identical values`,
        )
      }
    }
  }

  return allOk
}

/**
 * Main entry point.
 */
function main() {
  const sourceKeys = collectKeysFromSource()
  console.log(`Unique t('…') keys found in source: ${sourceKeys.size}`)

  const localeFiles = readdirSync(I18N_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace('.json', ''))

  let allOk = true
  const locales = new Map()

  for (const code of localeFiles) {
    const locale = loadLocale(code)
    if (!locale) {
      console.error(`  \u2717 ${code}: could not load locale file`)
      allOk = false
      continue
    }
    locales.set(code, locale)

    const localeKeys = new Set(locale.flat.keys())

    const missing = [...sourceKeys].filter((k) => !localeKeys.has(k))
    const unused = [...localeKeys].filter((k) => !sourceKeys.has(k))

    if (missing.length > 0) {
      console.error(`\n  \u2717 ${code}: ${missing.length} keys referenced in code but missing from ${code}.json`)
      for (const k of missing.slice(0, 20)) {
        console.error(`      missing: ${k}`)
      }
      if (missing.length > 20) {
        console.error(`      \u2026 and ${missing.length - 20} more`)
      }
      allOk = false
    } else {
      console.log(`  \u2713 ${code}: all ${locale.flat.size} keys present`)
    }

    if (unused.length > 0) {
      console.log(`    \u2139  ${unused.length} keys in ${code}.json are not referenced in source code`)
    }
  }

  if (locales.size > 1 && !runQualityCheck(locales)) {
    allOk = false
  }

  if (allOk) {
    console.log('\n\u2713 All translation keys are present in every locale, and no locale is a literal copy of another.')
    process.exit(0)
  } else {
    console.error('\n\u2717 Some locales are missing keys or contain literal copies of another locale. Fix them before deploying.')
    process.exit(1)
  }
}

main()
