import { cookies } from 'next/headers'
import type { Metadata } from 'next'
import { isRtl } from '@/lib/i18n/rtl'

const APP_NAME_AR = 'مكتبة بيان'
const APP_NAME_EN = 'Bayan Library'

const TITLES_AR: Record<string, string> = {
  '/': `${APP_NAME_AR} — مكتبتك الرقمية`,
  '/auth': `تسجيل الدخول — ${APP_NAME_AR}`,
  '/discover': `اكتشف — ${APP_NAME_AR}`,
  '/explore': `استكشاف — ${APP_NAME_AR}`,
  '/recommendations': `توصياتي — ${APP_NAME_AR}`,
  '/library': `المكتبة — ${APP_NAME_AR}`,
  '/library/submissions': `مساهماتي في النشر — ${APP_NAME_AR}`,
  '/reader': `قارئ الكتب — ${APP_NAME_AR}`,
  '/reviews': `المراجعات — ${APP_NAME_AR}`,
  '/billing': `الفواتير — ${APP_NAME_AR}`,
  '/publish': `نشر كتاب — ${APP_NAME_AR}`,
  '/admin': `لوحة الإدارة — ${APP_NAME_AR}`,
  '/design-system': `دليل التصميم — ${APP_NAME_AR}`,
  '/requests': `الطلبات — ${APP_NAME_AR}`,
  '/profile': `الملف الشخصي — ${APP_NAME_AR}`,
  '/bayan': `بيان — المساعد الذكي`,
  '/vocabulary': `المفردات — ${APP_NAME_AR}`,
}

const TITLES_EN: Record<string, string> = {
  '/': `${APP_NAME_EN} — Your Digital Library`,
  '/auth': `Login — ${APP_NAME_EN}`,
  '/discover': `Discover — ${APP_NAME_EN}`,
  '/explore': `Explore — ${APP_NAME_EN}`,
  '/recommendations': `My Recommendations — ${APP_NAME_EN}`,
  '/library': `My Library — ${APP_NAME_EN}`,
  '/library/submissions': `My Submissions — ${APP_NAME_EN}`,
  '/reader': `Book Reader — ${APP_NAME_EN}`,
  '/reviews': `Reviews — ${APP_NAME_EN}`,
  '/billing': `Billing — ${APP_NAME_EN}`,
  '/publish': `Publish Book — ${APP_NAME_EN}`,
  '/admin': `Admin Panel — ${APP_NAME_EN}`,
  '/design-system': `Design System — ${APP_NAME_EN}`,
  '/requests': `Requests — ${APP_NAME_EN}`,
  '/profile': `Profile — ${APP_NAME_EN}`,
  '/bayan': `Bayan — AI Assistant`,
  '/vocabulary': `Vocabulary — ${APP_NAME_EN}`,
}

/** Build metadata with a localized title for a given route path. */
export async function generatePageMetadata(
  pathname: string,
  extra?: Partial<Metadata>,
): Promise<Metadata> {
  const cookieStore = await cookies()
  const lang = cookieStore.get('bayan_language')?.value || 'ar'
  const titles = isRtl(lang) ? TITLES_AR : TITLES_EN
  const title = titles[pathname] || titles['/']

  return {
    title,
    ...extra,
  }
}
