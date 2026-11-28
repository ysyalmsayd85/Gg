import type { LucideIcon } from 'lucide-react'
import {
  BookDown,
  Heart,
  ShoppingCart,
  MessageSquareText,
  BookOpenCheck,
} from 'lucide-react'

export interface UserProfile {
  name: string
  email: string
  emailVerified: boolean
  avatarUrl: string
  bio?: string
  joinDate: string
  membership: string
}

export interface Stat {
  id: string
  label: string
  value: string
  hint?: string
  icon: LucideIcon
  accent: 'primary' | 'secondary' | 'chart3' | 'chart4' | 'chart5' | 'chart2'
}

export type ActivityType =
  | 'download'
  | 'favorite'
  | 'order'
  | 'review'
  | 'finished'

export interface ActivityItem {
  id: string
  type: ActivityType
  title: string
  meta: string
  time: string
}

export interface DeviceSession {
  id: string
  device: string
  browser: string
  os: 'windows' | 'macos' | 'ios' | 'android' | 'linux' | 'unknown'
  location: string
  lastActive: string
  current: boolean
}

export interface Language {
  code: string
  label: string
}

export const activityIcons: Record<ActivityType, LucideIcon> = {
  download: BookDown,
  favorite: Heart,
  order: ShoppingCart,
  review: MessageSquareText,
  finished: BookOpenCheck,
}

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
