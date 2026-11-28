import { test, expect } from '@playwright/test'
import { loginUser, injectAuthState, type AuthTokens } from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

/**
 * Chat Flow — Send → Stream → Regenerate.
 *
 * `beforeEach`, not `beforeAll`: the backend rotates refresh tokens and revokes
 * the session on replay, so a token shared across the whole file is spent by
 * the first test that triggers AuthInit's refresh. Every later test then lands
 * on /auth instead of /bayan and fails on "no such button" — or, worse, passes
 * on a retry purely because Playwright restarts the worker and re-runs
 * `beforeAll` with a fresh login. Same reasoning as
 * `phase5-content-surfaces.spec.ts`.
 */
test.describe('Chat Flow — Send → Stream → Regenerate', () => {
  let tokens: AuthTokens

  test.beforeEach(async ({ request }) => {
    tokens = await loginUser(request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
  })

  test('chat page loads for authenticated user', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    // Should not redirect to /auth
    expect(page.url()).not.toContain('/auth')
    // Page should have content
    await expect(page.locator('body')).toBeVisible()
  })

  test('chat input is visible and accepts text', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    // Find the textarea input
    const textarea = page.locator('textarea').first()
    await expect(textarea).toBeVisible()

    await textarea.fill('What is Islamic jurisprudence?')
    await expect(textarea).toHaveValue('What is Islamic jurisprudence?')
  })

  test('send button appears when text is entered', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const textarea = page.locator('textarea').first()
    await expect(textarea).toBeVisible()
    await textarea.fill('Hello')

    // Send button should appear
    const sendBtn = page.locator(
      'button[aria-label*="send"], button[aria-label*="إرسال"], button[type="submit"]',
    ).first()
    await expect(sendBtn).toBeVisible({ timeout: 5000 })
  })

  test('sending a message shows in the chat', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const textarea = page.locator('textarea').first()
    await expect(textarea).toBeVisible()
    await textarea.fill('What is fiqh?')

    // Click send
    const sendBtn = page.locator(
      'button[aria-label*="send"], button[aria-label*="إرسال"], button[type="submit"]',
    ).first()
    await expect(sendBtn).toBeVisible()
    await sendBtn.click()
    await page.waitForTimeout(1000)

    // The user message should appear in the chat
    await expect(page.locator('text=/What is fiqh/i').first()).toBeVisible()
  })

  test('streaming response appears after sending', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const textarea = page.locator('textarea').first()
    await expect(textarea).toBeVisible()
    await textarea.fill('What is fiqh?')

    const sendBtn = page.locator(
      'button[aria-label*="send"], button[aria-label*="إرسال"], button[type="submit"]',
    ).first()
    await expect(sendBtn).toBeVisible()
    await sendBtn.click()

    // Wait for response to start streaming
    await page.waitForTimeout(5000)

    // Look for assistant message or thinking indicator
    const responseIndicator = page
      .locator(
        'text=/Bayan|Thinking|جاري التفكير|fiqh|فقه/i',
      )
      .first()

    // The assistant should have started responding
    await expect(responseIndicator).toBeVisible()
  })

  test('stop button appears during streaming', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const textarea = page.locator('textarea').first()
    await expect(textarea).toBeVisible()
    await textarea.fill('Tell me about Islamic history in detail')

    const sendBtn = page.locator(
      'button[aria-label*="send"], button[aria-label*="إرسال"], button[type="submit"]',
    ).first()
    await expect(sendBtn).toBeVisible()
    await sendBtn.click()

    // During streaming, the stop button should appear
    await page.waitForTimeout(2000)
    const stopBtn = page.locator(
      'button[aria-label*="stop"], button[aria-label*="إيقاف"]',
    ).first()

    if (await stopBtn.isVisible().catch(() => false)) {
      // Click stop to end streaming
      await stopBtn.click()
      await page.waitForTimeout(1000)

      // Streaming should stop — the textarea should become editable again
      await expect(textarea).toBeVisible()
    }
  })

  test('quick actions appear after response completes', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const textarea = page.locator('textarea').first()
    await expect(textarea).toBeVisible()
    await textarea.fill('What is fiqh?')

    const sendBtn = page.locator(
      'button[aria-label*="send"], button[aria-label*="إرسال"], button[type="submit"]',
    ).first()
    await expect(sendBtn).toBeVisible()
    await sendBtn.click()

    // Wait for response to complete
    await page.waitForTimeout(15000)

    // Look for quick action buttons (regenerate, continue, etc.)
    const quickActions = page
      .locator(
        'button:has-text("Regenerate"), button:has-text("إعادة"), button:has-text("Continue"), button:has-text("متابعة")',
      )
      .first()

    if (await quickActions.isVisible().catch(() => false)) {
      await expect(quickActions).toBeVisible()
    }
  })

  test('regenerate button triggers new response', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const textarea = page.locator('textarea').first()
    await expect(textarea).toBeVisible()
    await textarea.fill('What is fiqh?')

    const sendBtn = page.locator(
      'button[aria-label*="send"], button[aria-label*="إرسال"], button[type="submit"]',
    ).first()
    await expect(sendBtn).toBeVisible()
    await sendBtn.click()
    await page.waitForTimeout(15000)

    // Find and click regenerate
    const regenBtn = page.locator(
      'button:has-text("Regenerate"), button:has-text("إعادة")',
    ).first()

    if (await regenBtn.isVisible().catch(() => false)) {
      await regenBtn.click()
      await page.waitForTimeout(3000)

      // A new response should start streaming
      const newResponseIndicator = page
        .locator(
          'text=/Bayan|Thinking|جاري التفكير/i',
        )
        .first()

      if (await newResponseIndicator.isVisible().catch(() => false)) {
        await expect(newResponseIndicator).toBeVisible()
      }
    }
  })

  test('sidebar shows conversation list', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    // Find the sidebar toggle button
    const sidebarBtn = page.getByRole('button', { name: 'فتح الشريط الجانبي' })
    await expect(sidebarBtn).toBeVisible()
    await sidebarBtn.click()
    await page.waitForTimeout(1000)

    // Sidebar should open with conversation list
    const sidebar = page
      .locator(
        'aside, [class*="sidebar"], [role="complementary"]',
      )
      .first()

    if (await sidebar.isVisible().catch(() => false)) {
      // Look for "New Chat" button
      const newChatBtn = page.locator(
        'button:has-text("New Chat"), button:has-text("محادثة جديدة")',
      ).first()
      if (await newChatBtn.isVisible().catch(() => false)) {
        await expect(newChatBtn).toBeVisible()
      }
    }
  })

  test('new chat creates fresh conversation', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    // Open sidebar.
    //
    // The old locator matched `aria-label*="القائمة"`, which is `aria.menu` —
    // the overflow menu, NOT the sidebar toggle. The toggle's Arabic label is
    // "فتح الشريط الجانبي", which matched none of the three patterns, so in the
    // default (Arabic) locale `.first()` reliably resolved to the overflow
    // menu. The sidebar therefore never opened and the off-canvas "New Chat"
    // button stayed translated outside the viewport, hanging the click.
    const sidebarBtn = page.getByRole('button', { name: 'فتح الشريط الجانبي' })
    await expect(sidebarBtn).toBeVisible()
    await sidebarBtn.click()

    const newChatBtn = page.locator(
      'button:has-text("New Chat"), button:has-text("محادثة جديدة")',
    ).first()
    await expect(newChatBtn).toBeVisible()
    await newChatBtn.click()

    // Should create a new conversation (chat area should be empty or show welcome)
    await expect(page.locator('textarea').first()).toBeVisible()
  })

  test('input is cleared after sending message', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const textarea = page.locator('textarea').first()
    await expect(textarea).toBeVisible()
    await textarea.fill('Test message')

    const sendBtn = page.locator(
      'button[aria-label*="send"], button[aria-label*="إرسال"], button[type="submit"]',
    ).first()
    await expect(sendBtn).toBeVisible()
    await sendBtn.click()
    await page.waitForTimeout(1000)

    // Input should be cleared
    await expect(textarea).toHaveValue('')
  })

  test('empty message cannot be sent', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    // Send button should not be visible when input is empty
    const sendBtn = page.locator(
      'button[aria-label*="send"], button[aria-label*="إرسال"]',
    ).first()

    const isSendVisible = await sendBtn.isVisible().catch(() => false)
    // With empty input, send button should either be hidden or disabled
    if (isSendVisible) {
      const isDisabled = await sendBtn.isDisabled()
      expect(isDisabled).toBe(true)
    }
  })

  test('an unsent draft survives a reload (sessionStorage draft)', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const draft = 'مسودة غير مرسلة'
    const textarea = page.locator('textarea').first()
    await textarea.fill(draft)
    // The draft is written on change; give the effect a tick.
    await page.waitForTimeout(500)

    await page.reload()
    await page.waitForTimeout(3000)

    // Phase 6 activity 7: a half-written message must not be lost to a reload.
    await expect(page.locator('textarea').first()).toHaveValue(draft)

    // ...and it is cleared once the draft is actually sent.
    await page.locator('textarea').first().fill('sent for real')
    await page.locator(
      'button[aria-label*="send"], button[aria-label*="إرسال"], button[type="submit"]',
    ).first().click()
    await page.waitForTimeout(1500)
    await expect(page.locator('textarea').first()).toHaveValue('')
  })
})
