import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'
import { cookies, headers } from 'next/headers'
import Script from 'next/script'
import {
  Cairo,
  Reem_Kufi,
  Geist_Mono,
  Inter,
  Noto_Sans_SC,
  Noto_Sans_Devanagari,
  Noto_Sans_Bengali,
} from 'next/font/google'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { InstallBanner } from '@/components/install-banner'
import { ServiceWorkerRegister } from '@/components/service-worker-register'
import { BottomNav } from '@/components/bottom-nav'
import { DesktopNav } from '@/components/desktop-nav'
import { SubscriptionExpiryBanner } from '@/components/subscription-expiry-banner'
import { LanguageInit } from '@/components/language-init'
import { AuthInit } from '@/components/auth-init'
import { PageTransition } from '@/components/page-transition'
import { ScrollToTop } from '@/components/scroll-to-top'
import { OfflineBanner } from '@/components/offline-banner'
import { AnalyticsWrapper } from '@/components/analytics-wrapper'
import { DevAnalyticsToggle } from '@/components/dev-analytics-toggle'
import { WebVitalsReporter } from '@/components/web-vitals-reporter'
import { ContentErrorBoundary } from '@/components/content-error-boundary'
import { isRtl } from '@/lib/i18n/rtl'
import { getTranslations, ensureFallbackEn } from '@/lib/i18n'
import { toJsonLd } from '@/lib/seo/json-ld'
import { SITE_URL } from '@/lib/site-url'
import {
  detectLanguageFromAcceptLanguage,
  isSupportedLanguage,
} from '@/lib/i18n/detect-language'
import './globals.css'

// Route protection: middleware.ts validates the JWT session cookie for protected
// routes. AuthInit calls checkAuthState() once on load.
// Individual pages redirect to /auth via useEffect guards.
// The backend enforces auth on every endpoint — unprotected pages
// rely on 401 rejection via the Axios interceptor.
// See PROJECT_MAP.md "Route Protection Strategy" for full details.

const LANGUAGE_COOKIE = 'bayan_language'

// Resolve the active locale the same way middleware.ts does, so the SSR HTML,
// the client cache seed and the <html lang/dir> all agree even on the very
// first anonymous visit (before a language cookie exists).
async function resolveLanguage(): Promise<string> {
  const cookieStore = await cookies()
  const fromCookie = cookieStore.get(LANGUAGE_COOKIE)?.value
  if (isSupportedLanguage(fromCookie)) return fromCookie
  const acceptLanguage = (await headers()).get('accept-language')
  return detectLanguageFromAcceptLanguage(acceptLanguage) || 'ar'
}

type FontVariant = 'latin' | 'zh' | 'hi' | 'bn'
const FONT_VARIANT_BY_LANG: Record<string, FontVariant> = {
  en: 'latin',
  es: 'latin',
  fr: 'latin',
  pt: 'latin',
  ru: 'latin',
  zh: 'zh',
  hi: 'hi',
  bn: 'bn',
}

const cairo = Cairo({
  variable: '--font-cairo',
  subsets: ['arabic', 'latin'],
  display: 'swap',
  preload: true,
})
const reemKufi = Reem_Kufi({
  variable: '--font-reem-kufi',
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'optional',
  preload: false,
})
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
  display: 'swap',
  preload: false,
})
const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin', 'cyrillic'],
  display: 'swap',
  preload: true,
})
const notoSc = Noto_Sans_SC({
  variable: '--font-noto-sc',
  subsets: ['latin'],
  display: 'swap',
  preload: false,
})
const notoHindi = Noto_Sans_Devanagari({
  variable: '--font-noto-hindi',
  subsets: ['devanagari', 'latin'],
  display: 'swap',
  preload: false,
})
const notoBengali = Noto_Sans_Bengali({
  variable: '--font-noto-bengali',
  subsets: ['bengali', 'latin'],
  display: 'swap',
  preload: false,
})

export async function generateMetadata(): Promise<Metadata> {
  const lang = await resolveLanguage()
  const title = isRtl(lang)
    ? 'مكتبة بيان — مكتبتك الرقمية'
    : 'Bayan Library — Your Digital Library'
  return {
    title,
    description:
      'مكتبة بيان: منصة عربية أنيقة لاستكشاف وقراءة وتنظيم الكتب. تجربة سلسة تعمل حتى دون اتصال بالإنترنت.',
    generator: 'v0.app',
    applicationName: 'مكتبة بيان',
    manifest: '/manifest.webmanifest',
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title: 'مكتبة بيان',
    },
    icons: {
      icon: [
        { url: '/icon-light-32x32.png', media: '(prefers-color-scheme: light)' },
        { url: '/icon-dark-32x32.png', media: '(prefers-color-scheme: dark)' },
        { url: '/icon.svg', type: 'image/svg+xml' },
      ],
      apple: '/apple-icon.png',
    },
  }
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  viewportFit: 'cover',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const lang = await resolveLanguage()
  const dir = isRtl(lang) ? 'rtl' : 'ltr'
  // Prime the server-side caches (fallbackEn included) so SSR renders real
  // translations, and embed the same data for the client to seed at first
  // paint — this is what eliminates the raw-key flash.
  const [translations, enTranslations] = await Promise.all([
    getTranslations(lang),
    ensureFallbackEn(),
  ])
  const fontVariant = FONT_VARIANT_BY_LANG[lang]

  // H-3: read the per-request nonce injected by middleware and thread it into
  // every inline <script> and <Script> component so they pass the nonce-based
  // CSP policy.  Next.js also reads the Content-Security-Policy request header
  // and auto-applies the nonce to framework bootstrap / hydration chunks.
  const nonce = (await headers()).get('x-nonce') || ''

  return (
    <html
      lang={lang}
      dir={dir}
      data-font={fontVariant}
      suppressHydrationWarning
      className={`${cairo.variable} ${reemKufi.variable} ${geistMono.variable} ${inter.variable} ${notoSc.variable} ${notoHindi.variable} ${notoBengali.variable} bg-background`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <Script
          src="/init-language.js"
          strategy="beforeInteractive"
          nonce={nonce}
        />
        <script
          id="bayan-i18n-seed"
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: `window.__BAYAN_I18N__=${toJsonLd({ [lang]: translations, en: enTranslations })};` }}
        />
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: toJsonLd({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'مكتبة بيان',
              url: SITE_URL,
              alternateName: 'Bayan Library',
              description: 'منصة عربية أنيقة لاستكشاف وقراءة وتنظيم الكتب',
              inLanguage: 'ar',
              potentialAction: {
                '@type': 'SearchAction',
                target: {
                  '@type': 'EntryPoint',
                  urlTemplate: `${SITE_URL}/explore?q={search_term_string}`,
                },
                'query-input': 'required name=search_term_string',
              },
            }),
          }}
        />
        {process.env.NODE_ENV === 'development' && (
          <Script id="font-metrics" strategy="afterInteractive" nonce={nonce}>
            {`
              if ('performance' in window && 'PerformanceObserver' in window) {
                try {
                  const observer = new PerformanceObserver((list) => {
                    const entries = list.getEntries().filter(e => e.name.includes('fonts.gstatic.com'))
                    entries.forEach(entry => {
                      if (entry.responseEnd > 0) {
                        console.debug('[Font Metric]', entry.name.split('/').pop(), {
                          fetchTime: entry.responseEnd - entry.responseStart + 'ms',
                          encodedSize: entry.encodedBodySize,
                          decodedSize: entry.decodedBodySize,
                        })
                      }
                    })
                  })
                  observer.observe({ type: 'resource', buffered: true })
                } catch(e) {}
                window.addEventListener('load', () => {
                  requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                      const el = document.querySelector('.font-sans')
                      if (el) {
                        const ff = getComputedStyle(el).fontFamily
                        if (ff && !ff.includes('Cairo')) {
                          console.debug('[Font Metric] FOUT detected — Cairo not yet loaded after paint')
                        } else if (ff && ff.includes('Cairo')) {
                          console.debug('[Font Metric] Cairo loaded in time — no FOUT')
                        }
                      }
                    })
                  })
                })
              }
            `}
          </Script>
        )}
      </head>
      <body className="font-sans antialiased">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg">
          تخطي إلى المحتوى الرئيسي
        </a>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
          nonce={nonce}
        >
          <LanguageInit />
          <AuthInit />
          <ContentErrorBoundary>
            <DesktopNav />
            <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
              <SubscriptionExpiryBanner />
            </div>
            {/* No bare Suspense here: with it, any page that suspends server-side
                (e.g. useSearchParams) leaves the boundary in its (empty)
                fallback on the server while the client hydrates the real
                content, which is a prod-only React #418 hydration mismatch. */}
            <div id="main-content" className="pb-20 lg:pb-0"><PageTransition>{children}</PageTransition></div>
          </ContentErrorBoundary>
          <InstallBanner />
          <Toaster richColors position="bottom-center" />
          <ServiceWorkerRegister />
          <BottomNav />
          <OfflineBanner />
          <ScrollToTop />
        </ThemeProvider>
        {/* Non-critical telemetry below the fold — streamed after hydration. */}
        <Suspense fallback={null}><AnalyticsWrapper /></Suspense>
        <Suspense fallback={null}><DevAnalyticsToggle /></Suspense>
        <Suspense fallback={null}><WebVitalsReporter /></Suspense>
      </body>
    </html>
  )
}
