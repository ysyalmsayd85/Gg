import { describe, it, expect, vi } from 'vitest'

const arData = {
  common: { app_name: 'مكتبة بيان', loading: 'جاري التحميل', no_results: 'لا توجد نتائج' },
  auth: { welcome: 'مرحباً', login: 'تسجيل الدخول' },
  nav: { home: 'الرئيسية' },
  book: { details: 'تفاصيل الكتاب' },
  errors: {
    not_found: 'الصفحة غير موجودة',
    server_error: 'خطأ في الخادم: {{code}}',
    repeated: 'مرحباً {{name}}، أهلاً {{name}}',
    mixed: '{{a}} and {{b}} and {{a}}',
  },
}

const enData = {
  common: { app_name: 'Bayan Library', loading: 'Loading' },
  auth: { welcome: 'Welcome' },
  nav: { home: 'Home' },
  book: { details: 'Book Details' },
  errors: {},
}

const zhData = {
  common: { app_name: '巴扬图书馆', loading: '加载中' },
  auth: { welcome: '欢迎' },
  nav: { home: '首页' },
  book: { details: '书籍详情' },
  errors: {},
}

vi.mock('@/lib/i18n/ar.json', () => ({ default: arData }))
vi.mock('@/lib/i18n/en.json', () => ({ default: enData }))
vi.mock('@/lib/i18n/zh.json', () => ({ default: zhData }))
vi.mock('@/lib/i18n/hi.json', () => ({ default: { common: {} } }))

import { getTranslations, translate } from '@/lib/i18n'

describe('i18n', () => {
  it('getTranslations returns Arabic by default', async () => {
    const t = await getTranslations('unknown')
    expect(t.common.app_name).toBe('مكتبة بيان')
  })

  it('getTranslations returns Arabic for "ar"', async () => {
    const t = await getTranslations('ar')
    expect(t.common.loading).toBe('جاري التحميل')
    expect(t.auth.welcome).toBe('مرحباً')
  })

  it('getTranslations returns English for "en"', async () => {
    const t = await getTranslations('en')
    expect(t.common.app_name).toBe('Bayan Library')
    expect(t.auth.welcome).toBe('Welcome')
  })

  it('getTranslations returns Chinese for "zh"', async () => {
    const t = await getTranslations('zh')
    expect(t.common.app_name).toBe('巴扬图书馆')
  })

  it('getTranslations caches results', async () => {
    const t1 = await getTranslations('ar')
    const t2 = await getTranslations('ar')
    expect(t1).toBe(t2)
  })

  it('translate returns the value for a dot-separated key', async () => {
    const t = await getTranslations('ar')
    expect(translate(t, 'common.app_name')).toBe('مكتبة بيان')
  })

  it('translate returns the key itself if not found', async () => {
    const t = await getTranslations('en')
    expect(translate(t, 'common.nonexistent')).toBe('common.nonexistent')
  })

  it('translate interpolates params', async () => {
    const t = await getTranslations('ar')
    expect(translate(t, 'errors.server_error', { code: 500 })).toBe('خطأ في الخادم: 500')
  })

  it('translate replaces every occurrence of a repeated placeholder (L-12)', async () => {
    const t = await getTranslations('ar')
    expect(translate(t, 'errors.repeated', { name: 'Ali' })).toBe('مرحباً Ali، أهلاً Ali')
  })

  it('translate replaces multiple distinct repeated placeholders (L-12)', async () => {
    const t = await getTranslations('ar')
    expect(translate(t, 'errors.mixed', { a: '1', b: '2' })).toBe('1 and 2 and 1')
  })

  it('translate leaves unknown placeholders untouched (L-12)', async () => {
    const t = await getTranslations('ar')
    expect(translate(t, 'errors.repeated', {})).toBe('مرحباً {{name}}، أهلاً {{name}}')
  })

  it('translate without params returns raw value', async () => {
    const t = await getTranslations('ar')
    expect(translate(t, 'errors.not_found')).toBe('الصفحة غير موجودة')
  })
})
