import type { LucideIcon } from 'lucide-react'
import {
  BookDown,
  Bookmark,
  ShoppingBag,
  Clock,
  Flame,
  Tags,
  Heart,
  Star,
  ShoppingCart,
  MessageSquareText,
  BookOpenCheck,
} from 'lucide-react'

import type { UserProfile, Stat, ActivityType, ActivityItem, DeviceSession, Language } from '@/lib/types/profile'
export type { UserProfile, Stat, ActivityType, ActivityItem, DeviceSession, Language }

/* ---------- Mock data ---------- */

export const mockUser: UserProfile = {
  name: 'خالد بن سليمان العتيبي',
  email: 'khaled.alotaibi@bayan.sa',
  emailVerified: true,
  avatarUrl: '/avatar-user.png',
  joinDate: 'انضم في مارس ٢٠٢٣',
  membership: 'عضوية بيان بلس',
}

export const mockStats: Stat[] = [
  {
    id: 'downloaded',
    label: 'الكتب المحمّلة',
    value: '١٢٨',
    hint: 'هذا العام',
    icon: BookDown,
    accent: 'primary',
  },
  {
    id: 'saved',
    label: 'الكتب المحفوظة',
    value: '٤٧',
    hint: 'في قائمتك',
    icon: Bookmark,
    accent: 'secondary',
  },
  {
    id: 'orders',
    label: 'الطلبات',
    value: '٢٣',
    hint: 'طلب مكتمل',
    icon: ShoppingBag,
    accent: 'chart3',
  },
  {
    id: 'hours',
    label: 'ساعات القراءة',
    value: '٣١٦',
    hint: 'ساعة إجمالاً',
    icon: Clock,
    accent: 'chart4',
  },
  {
    id: 'streak',
    label: 'سلسلة القراءة',
    value: '٤٢ يوماً',
    hint: 'أطول سلسلة: ٦٠',
    icon: Flame,
    accent: 'chart5',
  },
  {
    id: 'categories',
    label: 'التصنيفات المفضّلة',
    value: 'التاريخ · الأدب · التنمية',
    hint: 'أكثر ٣ تصنيفات',
    icon: Tags,
    accent: 'chart2',
  },
]

export const mockActivities: ActivityItem[] = [
  {
    id: 'a1',
    type: 'download',
    title: 'قمت بتحميل كتاب «مقدمة ابن خلدون»',
    meta: 'التاريخ والحضارة',
    time: 'قبل ١٠ دقائق',
  },
  {
    id: 'a2',
    type: 'favorite',
    title: 'أضفت كتاب «ساق البامبو» إلى المفضلة',
    meta: 'الرواية العربية',
    time: 'قبل ساعتين',
  },
  {
    id: 'a3',
    type: 'finished',
    title: 'أنهيت قراءة «فن اللامبالاة»',
    meta: 'التنمية الذاتية · ٢٨٠ صفحة',
    time: 'أمس',
  },
  {
    id: 'a4',
    type: 'review',
    title: 'كتبت مراجعة بخمس نجوم لكتاب «كافكا على الشاطئ»',
    meta: 'الأدب العالمي',
    time: 'قبل يومين',
  },
  {
    id: 'a5',
    type: 'order',
    title: 'أتممت طلب شراء «تاريخ موجز للزمن»',
    meta: 'العلوم · ٨٩ ريالاً',
    time: 'قبل ٣ أيام',
  },
  {
    id: 'a6',
    type: 'download',
    title: 'قمت بتحميل كتاب «الأمير الصغير»',
    meta: 'أدب الأطفال',
    time: 'قبل ٤ أيام',
  },
]

export const activityIcons: Record<ActivityType, LucideIcon> = {
  download: BookDown,
  favorite: Heart,
  order: ShoppingCart,
  review: MessageSquareText,
  finished: BookOpenCheck,
}

export const mockSessions: DeviceSession[] = [
  {
    id: 's1',
    device: 'الحاسب الشخصي',
    browser: 'Chrome على Windows',
    os: 'windows',
    location: 'الرياض، السعودية',
    lastActive: 'نشطة الآن',
    current: true,
  },
  {
    id: 's2',
    device: 'iPhone 15 Pro',
    browser: 'Safari على iOS',
    os: 'ios',
    location: 'جدة، السعودية',
    lastActive: 'قبل ٣ ساعات',
    current: false,
  },
  {
    id: 's3',
    device: 'MacBook Air',
    browser: 'Safari على macOS',
    os: 'macos',
    location: 'الدمام، السعودية',
    lastActive: 'أمس',
    current: false,
  },
  {
    id: 's4',
    device: 'Galaxy Tab S9',
    browser: 'Chrome على Android',
    os: 'android',
    location: 'المدينة المنورة، السعودية',
    lastActive: 'قبل ٥ أيام',
    current: false,
  },
]

export const languages: Language[] = [
  { code: 'ar', label: 'العربية' },
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'es', label: 'Español' },
  { code: 'de', label: 'Deutsch' },
  { code: 'tr', label: 'Türkçe' },
  { code: 'ur', label: 'اردو' },
  { code: 'fa', label: 'فارسی' },
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'zh', label: '中文' },
]

export const ratingStars = Star
