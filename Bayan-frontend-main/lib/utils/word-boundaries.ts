const CJK_SPLIT_RE =
  /([\u4e00-\u9fff\u3400-\u4dbf]{1,4}|\s+|(?<=[\u4e00-\u9fff\u3400-\u4dbf])(?=[^\u4e00-\u9fff\u3400-\u4dbf])|(?<=[^\u4e00-\u9fff\u3400-\u4dbf])(?=[\u4e00-\u9fff\u3400-\u4dbf]))/

const CJK_LANGUAGES = new Set(['zh'])

export function splitIntoWords(text: string, language?: string): string[] {
  if (!text) return []

  if (language && CJK_LANGUAGES.has(language.toLowerCase().slice(0, 2))) {
    return text
      .split(CJK_SPLIT_RE)
      .filter((s) => s.length > 0)
  }

  return text.split(/(\s+)/).filter((s) => s.length > 0)
}

export function isWordLikeSegment(segment: string): boolean {
  return !/^\s+$/.test(segment)
}

export function getWordAtOffset(text: string, offset: number): { word: string; start: number; end: number } | null {
  if (offset < 0 || offset >= text.length) return null
  if (/\s/.test(text[offset])) return null

  let start = offset
  while (start > 0 && !/\s/.test(text[start - 1])) start--
  let end = offset
  while (end < text.length && !/\s/.test(text[end])) end++

  const word = text.slice(start, end)
  return word.length > 0 ? { word, start, end } : null
}

export function stripLeadingTrailingPunctuation(text: string): string {
  return text.replace(/^[^\p{L}\p{N}]+/u, '').replace(/[^\p{L}\p{N}]+$/u, '')
}
