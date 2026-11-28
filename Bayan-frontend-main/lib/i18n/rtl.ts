export const RTL_LANGS = ['ar', 'ur'] as const

export function isRtl(lang: string): boolean {
  return (RTL_LANGS as readonly string[]).includes(lang)
}
