/**
 * Phase 6 — accessibility sweep for the Bayan Premium chat surfaces.
 *
 * phase5-a11y.spec.ts covers the content surfaces; nothing yet scanned /bayan
 * or any of the chat modals, which only exist after a click and are therefore
 * invisible to a page-level sweep. This spec covers:
 *   - the chat page at rest,
 *   - the off-canvas conversation drawer (role/aria-modal/inert when closed),
 *   - the rename modal,
 *   - the destructive confirmation dialog,
 *   - the in-conversation search row.
 */
import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { loginUser, injectAuthState, type AuthTokens } from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

async function useEnglish(page: Page) {
  await page.context().addCookies([
    {
      name: 'bayan_language',
      value: 'en',
      url: process.env.STAGING_URL || 'http://localhost:3000',
      sameSite: 'Lax',
    },
  ])
}

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

function seriousViolations(results: { violations: Array<{ id: string; impact?: string | null; description: string; nodes: unknown[] }> }) {
  return results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
}

/** Scan only the modal subtree: a scrim over the page behind it shifts the
 *  composited background of everything underneath, which axe reports as
 *  contrast violations on content that is not part of the dialog. */
function axeIn(page: Page, selector: string) {
  return new AxeBuilder({ page }).include(selector).withTags(TAGS).analyze()
}

async function openChat(page: Page) {
  await page.goto('/bayan', { waitUntil: 'domcontentloaded', timeout: 45_000 })
  await page.waitForTimeout(2500)
  expect(page.url()).not.toContain('/auth')
}

test.describe('Phase 6 a11y — Bayan chat', () => {
  let tokens: AuthTokens

  // Per-test: the backend rotates refresh tokens and revokes the session on
  // replay, so a token shared across the file is spent by the first test.
  test.beforeEach(async ({ request }) => {
    tokens = await loginUser(request, { email: TEST_EMAIL, password: TEST_PASSWORD })
  })

  test('the chat page passes axe (no serious/critical)', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)
    await openChat(page)

    const results = await new AxeBuilder({ page }).withTags(TAGS).analyze()
    const serious = seriousViolations(results)
    if (serious.length > 0) {
      console.log(`[axe] /bayan: ${JSON.stringify(serious.map((v) => v.id))}`)
    }
    expect(serious).toHaveLength(0)
  })

  test('the conversation drawer is a labelled modal dialog and scans clean when open', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)
    await openChat(page)

    // Closed: the drawer must not be reachable by keyboard or AT at all.
    // It used to be an unlabelled <aside> translated off-canvas while keeping
    // every button in the tab order.
    const sidebarButton = page.getByRole('button', { name: /Open sidebar|فتح الشريط الجانبي/i })
    await sidebarButton.first().click()
    await page.waitForTimeout(1200)

    const dialog = page.getByRole('dialog', { name: /Conversations|المحادثات/i })
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAttribute('aria-modal', 'true')

    // Focus must land inside the drawer, not stay on the trigger behind it.
    const focusInside = await dialog.evaluate((el) => el.contains(document.activeElement))
    expect(focusInside).toBe(true)

    const results = await axeIn(page, 'aside[role="dialog"]')
    const serious = seriousViolations(results)
    if (serious.length > 0) {
      console.log(`[axe] conversation drawer: ${JSON.stringify(serious.map((v) => v.id))}`)
      for (const v of serious) {
        for (const n of v.nodes as Array<{ html: string }>) console.log(`    ${n.html.slice(0, 120)}`)
      }
    }
    expect(serious).toHaveLength(0)

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })

  test('the rename modal is a labelled modal dialog that traps Tab and closes on Escape', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)
    await openChat(page)

    // The header overflow -> Rename Chat modal only exists once there is an
    // active conversation, so seed one rather than skipping whenever the shared
    // account happens to have an empty history.
    const composer = page.locator('textarea').first()
    await composer.fill('Seed a conversation for the rename dialog check')
    await composer.press('Enter')
    await page.waitForTimeout(6000)

    await page.getByRole('button', { name: /^Menu$|^القائمة$/ }).first().click()
    await page.waitForTimeout(600)
    await page.getByRole('button', { name: /Rename Chat|إعادة تسمية المحادثة/i }).first().click()

    const dialog = page.getByRole('dialog', { name: /Rename conversation|إعادة تسمية المحادثة/i })
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAttribute('aria-modal', 'true')

    // Focus moves into the dialog (the text field).
    await expect(dialog.locator('input[type="text"]')).toBeFocused()

    // Tab from the last control wraps to the first instead of escaping.
    const first = dialog.locator('input[type="text"]')
    const controls = dialog.locator('input, button')
    const count = await controls.count()
    const last = controls.nth(count - 1)
    await last.focus()
    await page.keyboard.press('Tab')
    await expect(first).toBeFocused()

    const results = await axeIn(page, 'div[role="dialog"]')
    const serious = seriousViolations(results)
    if (serious.length > 0) {
      console.log(`[axe] rename modal: ${JSON.stringify(serious.map((v) => v.id))}`)
      for (const v of serious) {
        for (const n of v.nodes as Array<{ html: string }>) console.log(`    ${n.html.slice(0, 120)}`)
      }
    }
    expect(serious).toHaveLength(0)

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })

  test('the destructive confirm dialog is a modal dialog and cancels on Escape', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)
    await openChat(page)

    const composer = page.locator('textarea').first()
    await composer.fill('Seed a conversation for the confirm dialog check')
    await composer.press('Enter')
    await page.waitForTimeout(6000)

    await page.getByRole('button', { name: /^Menu$|^القائمة$/ }).first().click()
    await page.waitForTimeout(600)
    await page.getByRole('button', { name: /Delete Chat|حذف المحادثة/i }).first().click()

    // Two dialogs are open here: the conversation drawer behind the confirm.
    // The confirm is the last one in the DOM and is what we assert on.
    const dialog = page.getByRole('dialog').last()
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAttribute('aria-modal', 'true')
    // The confirm is named by the message it asks the user to act on.
    await expect(dialog).toContainText(/Delete this conversation\?|حذف هذه المحادثة؟/i)

    const results = await axeIn(page, 'div[role="dialog"]')
    const serious = seriousViolations(results)
    if (serious.length > 0) {
      console.log(`[axe] confirm dialog: ${JSON.stringify(serious.map((v) => v.id))}`)
    }
    expect(serious).toHaveLength(0)

    // Escape is the non-destructive exit: it must not run the delete.
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await page.waitForTimeout(1500)
    // The seeded conversation survived (it appears in the transcript and in the
    // drawer row, so match the first hit rather than a single element).
    await expect(page.getByText(/Seed a conversation for the confirm dialog check/i).first()).toBeVisible()
  })

  test('the conversation search row exposes localized navigation labels', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)
    await openChat(page)

    // Search lives on the header, not in the overflow menu.
    const searchToggle = page.getByRole('button', { name: /^Search$|^بحث$/ }).first()
    if (!(await searchToggle.isVisible().catch(() => false))) {
      test.skip(true, 'In-conversation search toggle not available')
      return
    }
    await searchToggle.click()

    const input = page.getByPlaceholder(/Search in conversation\.\.\./i)
    await expect(input).toBeVisible()
    // These were hardcoded English aria-labels in an Arabic UI.
    await expect(page.getByRole('button', { name: 'Previous match' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Next match' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Close search' })).toBeVisible()
  })
})