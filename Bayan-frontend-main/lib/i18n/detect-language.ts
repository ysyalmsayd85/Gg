export const LANGUAGE_CODES = ['ar', 'en', 'zh', 'hi', 'es', 'fr', 'bn', 'ru', 'pt', 'ur'] as const

export type LanguageCode = (typeof LANGUAGE_CODES)[number]

export function isSupportedLanguage(value: string | undefined | null): value is LanguageCode {
  return !!value && (LANGUAGE_CODES as readonly string[]).includes(value)
}

/**
 * Pick the first supported language from an Accept-Language header value so
 * non-Arabic visitors do not silently default to Arabic. Mirrors the mapping
 * used by the middleware cookie and the root layout.
 */
export function detectLanguageFromAcceptLanguage(
  acceptLanguage: string | undefined | null,
): LanguageCode | null {
  if (!acceptLanguage) return null
  for (const part of acceptLanguage.split(',')) {
    const tag = part.split(';')[0].trim()
    const base = tag.split('-')[0].toLowerCase()
    if (isSupportedLanguage(base)) return base
  }
  return null
}