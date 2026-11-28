/**
 * Real Chromium audit driven by Playwright.
 *
 * Reads discovered routes, visits each static route, records title, HTTP status,
 * console errors, failed network requests and a screenshot. Writes JSON to
 * raw/browser-audit.json. Dynamic routes ([id]) are listed but not navigated.
 *
 * Usage: node browser/run-browser-audit.mjs
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const platform = path.resolve(here, '..');
const routesFile = path.join(platform, 'reports', 'routes-inventory.json');
const outFile = path.join(platform, 'raw', 'browser-audit.json');
const shotsDir = path.join(platform, 'screenshots');
const baseURL = process.env.AUDIT_FRONTEND_URL || 'http://localhost:3000';
const maxPages = Number(process.env.AUDIT_MAX_PAGES || 40);
const timeout = Number(process.env.AUDIT_TIMEOUT_MS || 20000);

fs.mkdirSync(shotsDir, { recursive: true });

let routes = [];
try {
  const inv = JSON.parse(fs.readFileSync(routesFile, 'utf8'));
  routes = (inv.frontend_routes || []).filter((r) => r.kind !== 'next_route_handler');
} catch (err) {
  fs.writeFileSync(outFile, JSON.stringify({ error: `no routes inventory: ${err}`, results: [] }, null, 2));
  process.exit(0);
}

const staticRoutes = routes.filter((r) => !r.dynamic).slice(0, maxPages);
const dynamicRoutes = routes.filter((r) => r.dynamic).map((r) => r.route);

const results = [];
const startedAt = new Date().toISOString();
let browser;
try {
  browser = await chromium.launch({ args: ['--disable-dev-shm-usage', '--no-sandbox'] });
} catch (err) {
  fs.writeFileSync(
    outFile,
    JSON.stringify({ startedAt, error: `chromium launch failed: ${err}`, results: [], dynamicRoutes }, null, 2),
  );
  process.exit(0);
}

const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });

for (const r of staticRoutes) {
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const warnings = [];
  const failedRequests = [];
  const responses = [];
  const expectedAuthProbes = [];
  // Hydration mismatches are recorded as warnings, not hard failures: they are
  // noisy in `next dev` and are reported separately rather than hiding the page.
  const isHydration = (text) => /hydrat/i.test(String(text));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 500);
    const locUrl = String(msg.location?.()?.url || '');
    if (isHydration(text)) {
      warnings.push(text);
      return;
    }
    // Chromium logs a console error for each failed network resource. An
    // anonymous session legitimately gets 401/403 from the auth probes, so do
    // not count that as a page failure.
    if (
      /Failed to load resource/i.test(text) &&
      /\/api\/v1\/auth\/(refresh|me)\b/.test(locUrl)
    ) {
      warnings.push(`expected-auth-probe: ${text}`);
      return;
    }
    consoleErrors.push(text);
  });
  page.on('pageerror', (err) => {
    const text = String(err).slice(0, 500);
    if (isHydration(text)) warnings.push(text);
    else pageErrors.push(text);
  });
  page.on('requestfailed', (req) =>
    failedRequests.push({ url: req.url().slice(0, 300), error: req.failure()?.errorText }),
  );
  page.on('response', (resp) => {
    if (resp.status() < 400) return;
    const url = resp.url().slice(0, 300);
    // An anonymous session is expected to get 401/403 from the auth probes.
    const isAuthProbe = /\/api\/v1\/auth\/(refresh|me)\b/.test(url) && [401, 403].includes(resp.status());
    if (isAuthProbe) expectedAuthProbes.push({ url, status: resp.status() });
    else responses.push({ url, status: resp.status() });
  });

  const url = new URL(r.route, baseURL).toString();
  const entry = { route: r.route, url, screenshot: null, status: null, title: null };
  try {
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
    entry.status = resp ? resp.status() : null;
    await page.waitForTimeout(1200);
    entry.title = await page.title();
    entry.finalUrl = page.url();
    const safe = (r.route === '/' ? 'root' : r.route.replace(/[^a-zA-Z0-9]+/g, '_'));
    const shot = path.join(shotsDir, `${safe}.png`);
    await page.screenshot({ path: shot, fullPage: false });
    entry.screenshot = path.relative(platform, shot);
    entry.consoleErrors = consoleErrors;
    entry.pageErrors = pageErrors;
    entry.warnings = warnings;
    entry.failedRequests = failedRequests;
    entry.httpErrors = responses;
    entry.expectedAuthProbes = expectedAuthProbes;
    entry.ok = !(pageErrors.length || consoleErrors.length || failedRequests.length || (entry.status && entry.status >= 400));
  } catch (err) {
    entry.error = String(err).slice(0, 500);
    entry.consoleErrors = consoleErrors;
    entry.warnings = warnings;
    entry.failedRequests = failedRequests;
    entry.expectedAuthProbes = expectedAuthProbes;
    entry.ok = false;
  }
  results.push(entry);
  await page.close();
}

await context.close();
await browser.close();

const summary = {
  startedAt,
  finishedAt: new Date().toISOString(),
  baseURL,
  pagesTested: results.length,
  passed: results.filter((x) => x.ok).length,
  failed: results.filter((x) => !x.ok).length,
  hydrationWarnings: results.reduce((n, x) => n + (x.warnings?.length || 0), 0),
  expectedAuthProbes: results.reduce((n, x) => n + (x.expectedAuthProbes?.length || 0), 0),
  dynamicRoutesSkipped: dynamicRoutes,
  results,
};
fs.writeFileSync(outFile, JSON.stringify(summary, null, 2));
console.log(`browser audit: ${summary.pagesTested} pages, ${summary.passed} pass, ${summary.failed} fail`);
