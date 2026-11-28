import { describe, it, expect } from 'vitest'
import { categoryColorMap, getCategoryColors } from '@/lib/data/category-colors'

describe('categoryColorMap', () => {
  const requiredFields: (keyof typeof categoryColorMap[string])[] = ['icon', 'bg', 'fg', 'gradientFrom', 'gradientTo']

  it('contains exactly 48 categories', () => {
    expect(Object.keys(categoryColorMap)).toHaveLength(48)
  })

  it.each(Object.keys(categoryColorMap))('entry "%s" has all required fields', (key) => {
    const entry = categoryColorMap[key]
    for (const field of requiredFields) {
      expect(entry).toHaveProperty(field)
      expect(typeof entry[field]).toBe('string')
      expect(entry[field].length).toBeGreaterThan(0)
    }
  })

  it('every fg matches a valid hex color pattern', () => {
    for (const entry of Object.values(categoryColorMap)) {
      expect(entry.fg).toMatch(/^#[0-9A-Fa-f]{6}$/)
    }
  })

  it('every gradientFrom is a valid hex color', () => {
    for (const entry of Object.values(categoryColorMap)) {
      expect(entry.gradientFrom).toMatch(/^#[0-9A-Fa-f]{6}$/)
    }
  })

  it('every gradientTo is a valid hex color', () => {
    for (const entry of Object.values(categoryColorMap)) {
      expect(entry.gradientTo).toMatch(/^#[0-9A-Fa-f]{6}$/)
    }
  })

  it('every bg is a valid oklch color', () => {
    for (const entry of Object.values(categoryColorMap)) {
      expect(entry.bg).toMatch(/^oklch\(/)
    }
  })

  it('every icon is a non-empty string', () => {
    for (const entry of Object.values(categoryColorMap)) {
      expect(entry.icon.length).toBeGreaterThan(0)
    }
  })

  it('all entries have unique keys', () => {
    const keys = Object.keys(categoryColorMap)
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('getCategoryColors', () => {
  it('returns correct entry for a known category', () => {
    const result = getCategoryColors('علوم إسلامية')
    expect(result.fg).toBe('#059669')
    expect(result.icon).toBe('Moon')
    expect(result.bg).toContain('oklch')
    expect(result.gradientFrom).toBe('#059669')
    expect(result.gradientTo).toBe('#34D399')
  })

  it('returns fallback for an unknown category', () => {
    const result = getCategoryColors('غير معروف')
    expect(result.fg).toBe('#1D4ED8')
    expect(result.icon).toBe('BookOpen')
    expect(result.gradientFrom).toBe('#1D4ED8')
    expect(result.gradientTo).toBe('#60A5FA')
  })

  it('returns correct entry for all 48 known categories', () => {
    for (const [name, expected] of Object.entries(categoryColorMap)) {
      const result = getCategoryColors(name)
      expect(result).toEqual(expected)
    }
  })
})
