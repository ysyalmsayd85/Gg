import type { MetadataRoute } from 'next'
import { cookies, headers } from 'next/headers'
import {
  detectLanguageFromAcceptLanguage,
  isSupportedLanguage,
} from '@/lib/i18n/detect-language'
import { isRtl } from '@/lib/i18n/rtl'

const LANGUAGE_COOKIE = 'bayan_language'

const COPY: Record<string, { name: string; short_name: string; description: string }> = {
  ar: {
    name: 'مكتبة بيان — مكتبتك الرقمية',
    short_name: 'مكتبة بيان',
    description: 'منصة عربية أنيقة لاستكشاف وقراءة وتنظيم الكتب، تعمل حتى دون اتصال بالإنترنت.',
  },
  ur: {
    name: 'بیان لائبریری — آپ کی ڈیجیٹل لائبریری',
    short_name: 'بیان لائبریری',
    description: 'کتابیں دریافت کرنے، پڑھنے اور ترتیب دینے کے لیے ایک شاندار پلیٹ فارم، جو انٹرنیٹ کے بغیر بھی کام کرتا ہے۔',
  },
  en: {
    name: 'Bayan Library — Your Digital Library',
    short_name: 'Bayan Library',
    description: 'An elegant platform for discovering, reading and organizing books — works offline.',
  },
}

// The PWA manifest is read once at install time, so `lang`/`dir` must reflect
// the visitor's active language instead of a hardcoded Arabic default.
async function resolveLanguage(): Promise<string> {
  const cookieStore = await cookies()
  const fromCookie = cookieStore.get(LANGUAGE_COOKIE)?.value
  if (isSupportedLanguage(fromCookie)) return fromCookie
  const acceptLanguage = (await headers()).get('accept-language')
  return detectLanguageFromAcceptLanguage(acceptLanguage) || 'ar'
}

const FALLBACK_COPY = COPY.en

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const lang = await resolveLanguage()
  const copy = COPY[lang] ?? FALLBACK_COPY

  return {
    name: copy.name,
    short_name: copy.short_name,
    description: copy.description,
    lang,
    dir: isRtl(lang) ? 'rtl' : 'ltr',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0b1f22',
    theme_color: '#4338CA',
    categories: ['books', 'education', 'productivity'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    screenshots: [
      {
        src: '/placeholder-logo.png',
        sizes: '1280x720',
        type: 'image/png',
        form_factor: 'wide',
        label: copy.short_name,
      },
      {
        src: '/placeholder-logo.svg',
        sizes: '640x1136',
        type: 'image/svg+xml',
        form_factor: 'narrow',
        label: copy.short_name,
      },
    ],
  }
}