export interface Translations {
  common: Record<string, string>
  auth: Record<string, string>
  nav: Record<string, string>
  book: Record<string, string>
  library: Record<string, string>
  discover: Record<string, string>
  profile: Record<string, string>
  reader: Record<string, string>
  request: Record<string, string>
  notifications: Record<string, string>
  settings: Record<string, string>
  errors: Record<string, string>
  explore: Record<string, string>
  gamification: Record<string, string>
  reviews: Record<string, string>
  billing: Record<string, string>
  admin: Record<string, string>
  design_system: Record<string, string>
  aria?: Record<string, string>
}

const translationsMap = new Map<string, Translations>()
let fallbackEn: Translations | null = null

async function loadTranslations(code: string): Promise<Translations> {
  switch (code) {
    case 'ar':
      return (await import('./ar.json')).default as Translations
    case 'en':
      return (await import('./en.json')).default as Translations
    case 'zh':
      return (await import('./zh.json')).default as Translations
    case 'hi':
      return (await import('./hi.json')).default as Translations
    case 'es':
      return (await import('./es.json')).default as Translations
    case 'fr':
      return (await import('./fr.json')).default as Translations
    case 'bn':
      return (await import('./bn.json')).default as Translations
    case 'ru':
      return (await import('./ru.json')).default as Translations
    case 'pt':
      return (await import('./pt.json')).default as Translations
    case 'ur':
      return (await import('./ur.json')).default as Translations
    default:
      return (await import('./ar.json')).default as Translations
  }
}

export async function getTranslations(code: string): Promise<Translations> {
  if (!translationsMap.has(code)) {
    const translations = await loadTranslations(code)
    translationsMap.set(code, translations)
  }
  // T5.2: ensure the English fallback is always loaded so a key missing from any
  // other locale resolves to its English value instead of the raw key string.
  if (!fallbackEn) {
    fallbackEn = await loadTranslations('en')
  }
  return translationsMap.get(code)!
}

export async function ensureFallbackEn(): Promise<Translations> {
  if (!fallbackEn) {
    fallbackEn = await loadTranslations('en')
  }
  return fallbackEn
}

const SEED_WINDOW_KEY = '__BAYAN_I18N__'

/**
 * Prime the server-side caches so SSR-rendered client components resolve
 * translation keys instead of rendering raw keys. Called from the root
 * layout before children render.
 */
export async function primeTranslations(code: string): Promise<Translations> {
  const translations = await getTranslations(code)
  if (!fallbackEn) {
    fallbackEn = await loadTranslations('en')
  }
  return translations
}

function loadWindowSeed(): Record<string, Translations> | null {
  if (typeof window === 'undefined') return null
  const data = (window as unknown as Record<string, unknown>)[SEED_WINDOW_KEY]
  if (!data || typeof data !== 'object') return null
  return data as Record<string, Translations>
}

/**
 * Synchronously populate the caches at first paint. layout.tsx embeds the
 * rendered locale (plus the en fallback) as window.__BAYAN_I18N__, so the
 * client can render translated text on the very first render — no flash of
 * raw i18n keys while getTranslations() resolves asynchronously.
 */
export function seedTranslations(
  seeded?: Record<string, Translations>,
): void {
  const source = seeded ?? loadWindowSeed()
  if (!source) return
  for (const [code, translations] of Object.entries(source)) {
    if (translations && typeof translations === 'object' && !translationsMap.has(code)) {
      translationsMap.set(code, translations)
    }
  }
  if (!fallbackEn && source.en) fallbackEn = source.en
}

// Warm the client caches at module load. No-op while SSR is running (no
// window), where primeTranslations() is used instead.
seedTranslations()

/**
 * Synchronous read of the already-seeded cache. Returns undefined when the
 * locale has not been seeded/fetched yet (caller must fall back to async
 * getTranslations). This is what client components must use on first render
 * to match SSR output and avoid hydration mismatches.
 */
export function getCachedTranslations(code: string): Translations | undefined {
  return translationsMap.get(code)
}

function resolveKey(
  obj: Record<string, unknown>,
  key: string,
): string | undefined {
  return key
    .split('.')
    .reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], obj) as
    | string
    | undefined
}

const LOCALE_MAP: Record<string, string> = {
  ar: 'ar-EG',
  en: 'en-US',
  zh: 'zh-CN',
  hi: 'hi-IN',
  es: 'es-ES',
  fr: 'fr-FR',
  bn: 'bn-BD',
  ru: 'ru-RU',
  pt: 'pt-BR',
  ur: 'ur-PK',
}

export function getIntlLocale(language: string): string {
  return LOCALE_MAP[language] || 'en-US'
}

export function translate(
  translations: Translations,
  key: string,
  params?: Record<string, string | number>,
): string {
  let value = resolveKey(translations as unknown as Record<string, unknown>, key)

  if (!value && fallbackEn) {
    value = resolveKey(fallbackEn as unknown as Record<string, unknown>, key)
  }

  if (!value) return key

  if (params) {
    // L-12: replace every occurrence of each placeholder, not just the first
    // one (String.replace with a string pattern only substitutes once).
    return value.replace(/\{\{(\w+)\}\}/g, (match, k: string) =>
      k in params ? String(params[k]) : match,
    )
  }

  return value
}
