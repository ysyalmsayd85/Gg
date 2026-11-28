/**
 * Lighthouse CI configuration for Bayan Frontend
 *
 * Usage:
 *   pnpm build && npx lhci autorun
 *
 * F2 (perf-phase-00 F2): a second `next dev` instance cannot boot while the
 * primary dev server runs (Next refuses a second instance of the same project),
 * so `lhci autorun` self-hosts the PRODUCTION server instead. Run `pnpm build`
 * first, then `lhci autorun`; for interactive runs against a live dev server,
 * collect directly with `lhci collect --url=<url>`.
 *
 * F-P0-01 (this repo): `next.config.mjs` sets `output: 'standalone'`, which does
 * NOT produce a `next start`-able server. The self-hosted command therefore runs
 * `node .next/standalone/server.js` (the standalone server) after seeding it with
 * `public/` + `.next/static` (both are required at runtime and absent from the
 * standalone folder after a fresh build). The command is idempotent: it removes
 * and re-copies both dirs before starting.
 *
 * Budgets:
 *   LCP  < 2.5s
 *   CLS  < 0.1
 *   TBT  < 200ms
 *   FCP  < 1.8s
 *   INP  < 200ms
 *   SI   < 3.4s
 */

module.exports = {
  ci: {
    collect: {
      startServerCommand:
        'bash -c "cd .next/standalone && mkdir -p .next && rm -rf .next/static && cp -r ../../.next/static .next/ && rm -rf public && cp -r ../../public . && HOSTNAME=127.0.0.1 PORT=4321 node server.js"',
      url: [
        'http://localhost:4321/auth',
        'http://localhost:4321/design-system',
        'http://localhost:4321/discover',
      ],
      numberOfRuns: 1,
      settings: {
        preset: 'desktop',
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['warn', { minScore: 0.8 }],
        'categories:accessibility': ['error', { minScore: 0.9 }],
        'categories:best-practices': ['warn', { minScore: 0.9 }],
        'categories:seo': ['warn', { minScore: 0.9 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
        'total-blocking-time': ['error', { maxNumericValue: 200 }],
        'first-contentful-paint': ['warn', { maxNumericValue: 1800 }],
        'speed-index': ['warn', { maxNumericValue: 3400 }],
        'interactive': ['warn', { maxNumericValue: 5000 }],
        'max-potential-fid': ['warn', { maxNumericValue: 100 }],
        'uses-responsive-images': ['warn'],
        'offscreen-images': ['warn'],
        'unused-javascript': ['warn'],
        'unused-css-rules': ['warn'],
        'uses-webp-images': ['warn'],
        'modern-image-formats': ['warn'],
        'no-document-write': ['error'],
        'uses-http2': ['error'],
        'uses-long-cache-ttl': ['warn'],
      },
    },
    upload: {
      target: 'temporary-public-storage',
    },
  },
}
