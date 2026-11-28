import { test, expect, type Page } from '@playwright/test'

// Covers Phase 3.1: no raw i18n keys on first paint, no English-copy screens
// after switching to each supported locale, and Accept-Language detection for
// anonymous visitors.
const BASE = 'http://localhost:3000'

// F-RTL (Phase 1): the app resolves the active locale cookie-first
// (middleware.ts writes `bayan_language`, layout.tsx renders from it, and the
// client language store honours the cookie before localStorage so SSR and
// hydration agree). Seed the cookie — exactly what setLanguage() does — rather
// than localStorage, which the cookie-first contract ignores on first paint.
async function seedLanguage(page: Page, code: string): Promise<void> {
  await page.context().addCookies([
    { name: 'bayan_language', value: code, url: BASE, sameSite: 'Lax' },
  ])
}
const LOCALES = [
  { code: 'en', rtl: false, welcome: 'Your comprehensive digital library', continueEmail: 'Continue with Email', subtitle: 'Log in to continue reading' },
  { code: 'ar', rtl: true, welcome: 'مكتبتك الرقمية العربية المتكاملة', continueEmail: 'المتابعة باستخدام البريد الإلكتروني', subtitle: 'سجّل الدخول لمتابعة القراءة' },
  { code: 'ur', rtl: true, welcome: 'آپ کی جامع ڈیجیٹل لائبریری', continueEmail: 'ای میل کے ساتھ جاری رکھیں', subtitle: 'پڑھنا جاری رکھنے کے لیے لاگ ان کریں' },
  { code: 'zh', rtl: false, welcome: '您的综合数字图书馆', continueEmail: '使用邮箱继续', subtitle: '登录以继续阅读' },
  { code: 'hi', rtl: false, welcome: 'आपकी व्यापक डिजिटल लाइब्रेरी', continueEmail: 'ईमेल से जारी रखें', subtitle: 'पढ़ना जारी रखने के लिए लॉग इन करें' },
  { code: 'es', rtl: false, welcome: 'Tu biblioteca digital completa', continueEmail: 'Continuar con correo', subtitle: 'Inicia sesión para seguir leyendo' },
  { code: 'fr', rtl: false, welcome: 'Votre bibliothèque numérique complète', continueEmail: 'Continuer avec Email', subtitle: 'Connectez-vous pour continuer à lire' },
  { code: 'bn', rtl: false, welcome: 'আপনার ব্যাপক ডিজিটাল লাইব্রেরি', continueEmail: 'ইমেইল দিয়ে চালিয়ে যান', subtitle: 'পড়া চালিয়ে যেতে লগইন করুন' },
  { code: 'ru', rtl: false, welcome: 'Ваша комплексная цифровая библиотека', continueEmail: 'Продолжить с Email', subtitle: 'Войдите, чтобы продолжить чтение' },
  { code: 'pt', rtl: false, welcome: 'Sua biblioteca digital completa', continueEmail: 'Continuar com Email', subtitle: 'Faça login para continuar lendo' },
]

for (const locale of LOCALES) {
  test(`auth page for ${locale.code} shows localized text, correct dir, no raw keys`, async ({ page }) => {
    await seedLanguage(page, locale.code)
    await page.goto('/auth')
    const dir = await page.locator('html').getAttribute('dir')
    expect(dir).toBe(locale.rtl ? 'rtl' : 'ltr')
    await expect(page.locator('html')).toHaveAttribute('lang', locale.code, { timeout: 15_000 })
    // /auth opens on the WelcomeScreen whose brand tagline is the
    // auth.default_subtitle key — it must be localised on first paint.
    await expect(page.getByText(locale.welcome, { exact: true }).first()).toBeVisible({ timeout: 15_000 })
    // Enter the email flow — the login form must render the localised
    // login subtitle, proving per-screen localisation after a client-side step.
    await page.getByRole('button', { name: locale.continueEmail, exact: true }).click()
    await expect(page.getByText(locale.subtitle, { exact: true }).first()).toBeVisible({ timeout: 15_000 })
    const bodyText = await page.locator('body').innerText()
    expect(bodyText).not.toContain('auth.login_subtitle')
    // no leaked raw i18n keys of the form section.section.key
    expect(bodyText).not.toMatch(/^.*\.\w+\.\w+.*$/m)
  })
}

test('anonymous English visitor is served English (Accept-Language detection)', async ({ browser }) => {
  // Fresh context whose accept-language is English and carries no language
  // cookie — middleware must detect en and render the html lang/dir accord
  // (default Playwright locale ar-SA would otherwise pin Arabic).
  const context = await browser.newContext({ locale: 'en-US' })
  const page = await context.newPage()
  await page.goto('/auth')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en', { timeout: 15_000 })
  // wait for client hydration to swap the SSR spinner for the WelcomeScreen
  await expect(page.getByText('Your comprehensive digital library', { exact: true }).first()).toBeVisible({ timeout: 15_000 })
  // the WelcomeScreen tagline should be the localized English copy
  const bodyText = await page.locator('body').innerText()
  expect(bodyText).toContain('Your comprehensive digital library')
  await context.close()
})