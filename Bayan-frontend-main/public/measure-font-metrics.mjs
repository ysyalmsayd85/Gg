#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Font Loading Metrics — CLI helper
 *
 * Run in browser devtools console or paste into a page to collect font metrics.
 *
 * Usage:
 *   1. Open the page in Chrome
 *   2. Run: node measure-font-metrics.mjs
 *     or paste the snippet below into the browser console
 *
 * Console snippet:
 *   (async () => {
 *     const { fontMetrics } = await import('/measure-font-metrics.mjs')
 *     const metrics = await fontMetrics()
 *     console.table(metrics)
 *   })()
 */

export async function fontMetrics() {
  if (typeof document === 'undefined') return { error: 'browser only' }
  await document.fonts.ready

  const fonts = [...document.fonts].map((f) => ({
    family: f.family,
    status: f.status,
    loaded: f.loaded,
  }))

  const perfEntries = performance.getEntriesByType('resource').filter((e) =>
    e.name.includes('fonts.gstatic.com'),
  )
  const resourceMetrics = perfEntries.map((e) => ({
    font: e.name.split('/').pop(),
    duration: Math.round(e.responseEnd - e.fetchStart) + 'ms',
    encodedSize: e.encodedBodySize,
    decodedSize: e.decodedBodySize,
  }))

  const paintEntries = performance.getEntriesByType('paint')
  const fcp = paintEntries.find((e) => e.name === 'first-contentful-paint')

  return {
    fonts,
    resourceMetrics,
    fcp: fcp ? Math.round(fcp.startTime) + 'ms' : 'N/A',
    totalFonts: fonts.length,
    loadedFonts: fonts.filter((f) => f.status === 'loaded').length,
  }
}

if (typeof process !== 'undefined' && process.argv[1]?.endsWith('measure-font-metrics.mjs')) {
  console.log('Open the page in a browser and paste the console snippet shown above.')
}
