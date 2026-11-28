import { describe, it, expect } from 'vitest'
import {
  checkContentIntegrity,
  checkParagraphText,
  assertPageIntegrity,
} from '@/lib/api/reader'
import { mockBook, mockPageParagraphs } from '@/lib/dev-fixtures/reader-data'

// FP-1.3 render-fidelity: the reader must type scanned books correctly. These
// tests pin script integrity (no mojibake), Tashkeel preservation, and page
// sequencing for the dev-fixture book — the standing-in for the staged e2e
// render test until a live backend is available.

const TASHKEEL = /[\u064B-\u0652\u0670]/

function canonicalFixture(language = 'ar') {
  return {
    status: 'ready' as const,
    book_id: 1,
    language,
    chapters: [],
    paragraphs: mockPageParagraphs.map((text, index) => ({ index, text })),
    total_paragraphs: mockPageParagraphs.length,
  }
}

describe('FP-1.3 render fidelity', () => {
  it('passes the dev-fixture Arabic book through the full integrity check', () => {
    expect(checkContentIntegrity(canonicalFixture('ar'))).toEqual([])
  })

  it('preserves Tashkeel (diacritics) in the fixture paragraphs', () => {
    for (const text of mockPageParagraphs) {
      expect(TASHKEEL.test(text)).toBe(true)
      expect(text).not.toMatch(/[\uFFFD\u00C0-\u00FF]/)
    }
    expect(mockPageParagraphs[0]).toContain('المصطفى')
  })

  it('accepts Urdu (nastaliq) content for the ur language', () => {
    const urdu = [
      'اب ہم ایک نئی کہانی کا آغاز کرتے ہیں، جو ہمارے دلوں میں روشنی بھر دیگی۔',
      'اور راستہ لمبا تھا، مگر ہم چلتے رہے، کیونکہ منزل کی محبت ہمیں بلاتی تھی۔',
    ]
    const content = canonicalFixture('ur')
    content.paragraphs = urdu.map((text, index) => ({ index, text }))
    content.total_paragraphs = urdu.length
    expect(checkContentIntegrity(content)).toEqual([])
  })

  it('accepts Bengali content without applying the Arabic-script ratio', () => {
    const bengali = 'একটি নতুন গল্পের শুরু, হৃদয়ে আলো ছড়িয়ে দেওয়ার জন্য।'
    expect(checkParagraphText(bengali, 'bn')).toEqual([])
  })

  it('accepts English content for the en language', () => {
    expect(checkParagraphText("It was a bright cold day in April, and the clocks were striking thirteen.", 'en')).toEqual([])
  })

  it('flags scanned Arabic degraded into Latin mojibake', () => {
    const latinized = 'Ø§ÙÙØµÙÙ Ø§ÙØ£ÙÙÙ'
    expect(checkParagraphText(latinized, 'ar').join('; ')).toContain('binary or mojibake')
  })

  it('flags mixed-script garbage where letters are not Arabic-dominant', () => {
    const mixed = 'hello h1v3q9 hello to the world إدارة hello'
    expect(checkParagraphText(mixed, 'ar').join('; ')).toContain('binary or mojibake')
  })

  it('flags control bytes hidden in a scanned page', () => {
    const dirty = 'قال شيئًا يقوله\u0000وسط السطر'
    expect(checkParagraphText(dirty, 'ar').join('; ')).toContain('binary or mojibake')
  })

  it('keeps the fixture page values within the published page count (mockBook.totalPages)', () => {
    const bookPages = mockBook.totalPages
    const monotonicPages = Array.from({ length: 20 }, (_, i) => Math.min(i + 1, bookPages))
    expect(assertPageIntegrity(monotonicPages, bookPages)).toEqual([])
    expect(assertPageIntegrity([1, 2, bookPages + 1], bookPages).join('; ')).toContain(
      'exceeds',
    )
  })
})