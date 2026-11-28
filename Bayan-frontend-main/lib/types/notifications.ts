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
  accent: 'primary' | 'secondary' | 'chart3' | 'chart4' | 'chart5'
}

export const notificationTypeMeta: Record<NotificationType, NotificationTypeMeta> = {
  bookFound: { label: 'notifications.type_book_found', icon: BookCheck, accent: 'secondary' },
  requestUpdate: { label: 'notifications.type_request_update', icon: PackageCheck, accent: 'primary' },
  system: { label: 'notifications.type_system', icon: BellRing, accent: 'chart5' },
  discovery: { label: 'notifications.type_discovery', icon: Sparkles, accent: 'chart4' },
  offer: { label: 'notifications.type_offer', icon: Tag, accent: 'chart3' },
  review: { label: 'notifications.type_review', icon: MessageSquareText, accent: 'primary' },
}

export const dateGroupLabels: Record<DateGroup, string> = {
  today: 'notifications.today',
  yesterday: 'notifications.yesterday',
  thisWeek: 'notifications.this_week',
  earlier: 'notifications.earlier',
}

export const dateGroupOrder: DateGroup[] = [
  'today',
  'yesterday',
  'thisWeek',
  'earlier',
]

export interface NotificationPreference {
  id: string
  label: string
  description: string
  icon: string
  enabled: boolean
}

export const reviewStar = Star
