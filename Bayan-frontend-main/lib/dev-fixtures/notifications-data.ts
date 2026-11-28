import type { LucideIcon } from 'lucide-react'
import {
  BookCheck,
  PackageCheck,
  Sparkles,
  BellRing,
  Tag,
  MessageSquareText,
  Star,
} from 'lucide-react'

/* ---------- Types ---------- */

export type NotificationType =
  | 'bookFound'
  | 'requestUpdate'
  | 'system'
  | 'discovery'
  | 'offer'
  | 'review'

export type DateGroup = 'today' | 'yesterday' | 'thisWeek' | 'earlier'

export interface AppNotification {
  id: string
  type: NotificationType
  title: string
  description: string
  time: string
  read: boolean
  group: DateGroup
}

export interface NotificationTypeMeta {
  label: string
  icon: LucideIcon
  /** design-system accent token */
  accent: 'primary' | 'secondary' | 'chart3' | 'chart4' | 'chart5'
}

/* ---------- Type metadata (icon + accent per type) ---------- */

export const notificationTypeMeta: Record<
  NotificationType,
  NotificationTypeMeta
> = {
  bookFound: { label: 'كتاب متوفّر', icon: BookCheck, accent: 'secondary' },
  requestUpdate: {
    label: 'تحديث طلب',
    icon: PackageCheck,
    accent: 'primary',
  },
  system: { label: 'تحديث النظام', icon: BellRing, accent: 'chart5' },
  discovery: { label: 'اكتشاف جديد', icon: Sparkles, accent: 'chart4' },
  offer: { label: 'عرض وخصم', icon: Tag, accent: 'chart3' },
  review: { label: 'مراجعة', icon: MessageSquareText, accent: 'primary' },
}

export const dateGroupLabels: Record<DateGroup, string> = {
  today: 'اليوم',
  yesterday: 'أمس',
  thisWeek: 'هذا الأسبوع',
  earlier: 'أقدم',
}

/** display order for groups */
export const dateGroupOrder: DateGroup[] = [
  'today',
  'yesterday',
  'thisWeek',
  'earlier',
]

/* ---------- Mock data ---------- */

export const mockNotifications: AppNotification[] = [
  {
    id: 'n1',
    type: 'bookFound',
    title: 'الكتاب الذي طلبته أصبح متوفّراً',
    description:
      'كتاب «البحث عن الوقت المفقود» لمارسيل بروست متاح الآن للتحميل من مكتبتك.',
    time: 'قبل ٥ دقائق',
    read: false,
    group: 'today',
  },
  {
    id: 'n2',
    type: 'requestUpdate',
    title: 'تم شحن طلبك',
    description:
      'طلبك رقم ‎#٤٥٢٩ في طريقه إليك، ومن المتوقّع وصوله خلال يومين عمل.',
    time: 'قبل ساعة',
    read: false,
    group: 'today',
  },
  {
    id: 'n3',
    type: 'discovery',
    title: 'اكتشاف جديد يناسب ذوقك',
    description:
      'بناءً على قراءاتك في التاريخ، نقترح عليك «سقوط الأندلس» — نال إعجاب قرّاء مثلك.',
    time: 'قبل ٣ ساعات',
    read: true,
    group: 'today',
  },
  {
    id: 'n4',
    type: 'offer',
    title: 'خصم حصري لأعضاء بيان بلس',
    description: 'استمتع بخصم ٣٠٪ على قسم الروايات العالمية حتى نهاية الأسبوع.',
    time: 'أمس، ٦:٤٠ م',
    read: false,
    group: 'yesterday',
  },
  {
    id: 'n5',
    type: 'system',
    title: 'تحديث جديد للتطبيق',
    description:
      'أصبح بإمكانك الآن الاستماع للكتب الصوتية وضبط سرعة التلاوة في الإصدار الأخير.',
    time: 'أمس، ١١:١٥ ص',
    read: true,
    group: 'yesterday',
  },
  {
    id: 'n6',
    type: 'review',
    title: 'ردّ على مراجعتك',
    description:
      'أعجب ١٢ قارئاً بمراجعتك لكتاب «كافكا على الشاطئ» وأضاف أحدهم تعليقاً.',
    time: 'الثلاثاء',
    read: true,
    group: 'thisWeek',
  },
  {
    id: 'n7',
    type: 'bookFound',
    title: 'عاد الكتاب إلى المخزون',
    description:
      'النسخة الورقية من «مئة عام من العزلة» متوفّرة مجدداً بعد نفادها.',
    time: 'الأحد',
    read: true,
    group: 'thisWeek',
  },
  {
    id: 'n8',
    type: 'discovery',
    title: 'قائمة قراءة جديدة',
    description:
      'أنشأنا لك قائمة «روائع الأدب الروسي» تضم ٨ كتب مختارة بعناية.',
    time: '١٤ رمضان',
    read: true,
    group: 'earlier',
  },
  {
    id: 'n9',
    type: 'requestUpdate',
    title: 'تم إلغاء الطلب واسترداد المبلغ',
    description:
      'تمّت إعادة مبلغ ٨٩ ريالاً إلى محفظتك بنجاح بعد إلغاء الطلب ‎#٤٤١٠.',
    time: '٦ رمضان',
    read: true,
    group: 'earlier',
  },
]

/* ---------- Preferences ---------- */

export interface NotificationPreference {
  id: string
  label: string
  description: string
  icon: string
  enabled: boolean
}

export const mockPreferences: NotificationPreference[] = [
  {
    id: 'book_available',
    label: 'تنبيهات الكتب المتاحة',
    description: 'أعلمني عندما يتوفّر كتاب طلبته أو أضفته لقائمة الانتظار',
    icon: 'BookCheck',
    enabled: true,
  },
  {
    id: 'order_updates',
    label: 'تحديثات الطلبات',
    description: 'حالة الشحن والتوصيل والفواتير والاسترداد',
    icon: 'PackageCheck',
    enabled: true,
  },
  {
    id: 'discoveries',
    label: 'اكتشافات جديدة',
    description: 'توصيات وقوائم قراءة مختارة بناءً على اهتماماتك',
    icon: 'Sparkles',
    enabled: false,
  },
  {
    id: 'offers',
    label: 'العروض والخصومات',
    description: 'إشعارات بالعروض الحصرية لأعضاء بيان',
    icon: 'Tag',
    enabled: true,
  },
  {
    id: 'system',
    label: 'تحديثات النظام',
    description: 'ميزات جديدة وتحسينات على التطبيق',
    icon: 'BellRing',
    enabled: false,
  },
]

export const reviewStar = Star
