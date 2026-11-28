import { describe, it, expect } from 'vitest'
import { toJsonLd } from '@/lib/seo/json-ld'
import {
  bookSeoTitle,
  bookSeoDescription,
  bookSeoBrand,
  buildBookJsonLd,
} from '@/lib/seo/book-seo'

describe('toJsonLd (FP-9.1 JSON-LD escaping)', () => {
  it('remains valid JSON after escaping (round-trips through JSON.parse)', () => {
    const value = { name: 'من <b>& ليش', author: 'someone</script>' }
    const out = toJsonLd(value)
    expect(() => JSON.parse(out)).not.toThrow()
    expect(JSON.parse(out)).toEqual(value)
  })

  it('escapes <, > and & so a closing script tag can never appear raw', () => {
    const out = toJsonLd({ name: '</script><script>alert(1)</script>&amp;' })
    expect(out).not.toContain('</script>')
    expect(out).not.toContain('<script>')
    expect(out).not.toContain('&amp;')
    expect(out).toContain('\\u003c/script\\u003e')
    expect(out).toContain('\\u0026')
  })

  it('handles undefined-valued keys (JSON.stringify drops them)', () => {
    const out = toJsonLd({ name: 'x', author: undefined })
    expect(out).not.toContain('author')
    expect(JSON.parse(out)).toEqual({ name: 'x' })
  })
})

describe('book SEO helpers (FP-9.4 localized search templates)', () => {
  describe('bookSeoBrand', () => {
    it('uses the Arabic app name for RTL locales and English otherwise', () => {
      expect(bookSeoBrand('ar')).toBe('مكتبة بيان')
      expect(bookSeoBrand('ur')).toBe('مكتبة بيان')
      expect(bookSeoBrand('en')).toBe('Bayan Library')
      expect(bookSeoBrand('fr')).toBe('Bayan Library')
    })
  })

  describe('bookSeoTitle', () => {
    it('localizes the template by locale', () => {
      const book = { title: 'ثلاثية غرناطة' }
      expect(bookSeoTitle(book, 'ar')).toBe('ثلاثية غرناطة — مكتبة بيان')
      expect(bookSeoTitle(book, 'en')).toBe('ثلاثية غرناطة — Bayan Library')
    })

    it('falls back to the app name when there is no title', () => {
      expect(bookSeoTitle({}, 'en')).toBe('Bayan Library')
    })
  })

  describe('bookSeoDescription', () => {
    it('uses the book description truncated to 160 chars', () => {
      const long = 'x'.repeat(300)
      expect(bookSeoDescription({ title: 't', description: long }, 'en')).toBe('x'.repeat(160))
    })

    it('builds an Arabic template when no description and RTL locale', () => {
      expect(bookSeoDescription({ title: 'ك', author: 'م' }, 'ar')).toBe('كتاب ك — تأليف م')
      expect(bookSeoDescription({ title: 'ك' }, 'ar')).toBe('كتاب ك')
    })

    it('builds an English template when no description and LTR locale', () => {
      expect(bookSeoDescription({ title: 'K', author: 'M' }, 'en')).toBe('Book "K" by M')
      expect(bookSeoDescription({ title: 'K' }, 'en')).toBe('Book "K"')
    })
  })

  describe('buildBookJsonLd', () => {
    it('builds the schema.org Book object with an absolute url', () => {
      const book = { title: 't', author: 'a', language: 'ar', pages: 120 }
      const jsonLd = buildBookJsonLd(book, 'en', 'https://site.example', '42')
      expect(jsonLd['@type']).toBe('Book')
      expect(jsonLd.url).toBe('https://site.example/book/42')
      expect(jsonLd.inLanguage).toBe('ar')
      expect(jsonLd.numberOfPages).toBe(120)
      expect(jsonLd.author).toEqual({ '@type': 'Person', name: 'a' })
    })

    it('falls back to the app locale for inLanguage when the book lacks one', () => {
      const jsonLd = buildBookJsonLd({ title: 't' }, 'fr', 'https://site.example', '1')
      expect(jsonLd.inLanguage).toBe('fr')
    })

    it('produces a script-tag-safe serialized payload via toJsonLd', () => {
      const jsonLd = buildBookJsonLd({ title: '</script>' }, 'ar', 'https://s', '1')
      const out = toJsonLd(jsonLd)
      expect(out).not.toContain('</script>')
      expect(JSON.parse(out)).toEqual(jsonLd)
    })
  })
})