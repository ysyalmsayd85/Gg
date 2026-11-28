'use client'

import { BookMarked, Users, FileText, Star, TrendingUp, BookPlus } from 'lucide-react'
import { getIntlLocale } from '@/lib/i18n'
import { useAdmin } from '@/lib/hooks/use-admin'
import { useLanguage } from '@/lib/hooks/use-language'

export function StatCard({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: React.ElementType
  label: string
  value: string
  accent: string
}) {
  return (
    <div className="glass-strong rounded-2xl p-5">
      <div className="flex items-center gap-4">
        <div className={`flex size-12 items-center justify-center rounded-xl ${accent}`}>
          <Icon className="size-6 text-white" />
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground">{value}</p>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
      </div>
    </div>
  )
}

function CategoryBar({ category, count, max, language }: { category: string; count: number; max: number; language: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-16 text-sm text-muted-foreground">{category}</span>
      <div className="flex-1 overflow-hidden rounded-full bg-accent/30">
        <div
          className="h-2 rounded-full bg-primary transition-all"
          style={{ width: `${(count / max) * 100}%` }}
        />
      </div>
      <span className="w-12 text-right text-sm font-medium text-foreground">
        {count.toLocaleString(getIntlLocale(language))}
      </span>
    </div>
  )
}

export function OverviewTab({ stats, t, language }: { stats: NonNullable<ReturnType<typeof useAdmin>['stats']>; t: ReturnType<typeof useLanguage>['t']; language: string }) {
  const maxCategory = stats.books_by_category.length > 0
    ? Math.max(...stats.books_by_category.map((b) => b.count))
    : 0

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={BookMarked} label={t('admin.total_books')} value={stats.total_books.toLocaleString(getIntlLocale(language))} accent="bg-blue-600" />
        <StatCard icon={Users} label={t('admin.total_users')} value={stats.total_users.toLocaleString(getIntlLocale(language))} accent="bg-emerald-600" />
        <StatCard icon={FileText} label={t('admin.total_requests')} value={stats.total_requests.toLocaleString(getIntlLocale(language))} accent="bg-amber-600" />
        <StatCard icon={Star} label={t('admin.total_reviews')} value={stats.total_reviews.toLocaleString(getIntlLocale(language))} accent="bg-purple-600" />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="glass-strong rounded-2xl p-5">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="size-5 text-primary" />
            <h2 className="font-heading font-bold text-foreground">{t('admin.today')}</h2>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{t('admin.new_users_today')}</span>
              <span className="font-bold text-foreground">{stats.new_users_today}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{t('admin.books_added_today')}</span>
              <span className="font-bold text-foreground">{stats.books_added_today}</span>
            </div>
          </div>
        </div>

        <div className="glass-strong rounded-2xl p-5">
          <div className="mb-4 flex items-center gap-2">
            <BookPlus className="size-5 text-primary" />
            <h2 className="font-heading font-bold text-foreground">{t('admin.requests_by_status')}</h2>
          </div>
          <div className="space-y-3">
            {stats.requests_by_status.map((r) => (
              <div key={r.status} className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{r.status}</span>
                <span className="font-bold text-foreground">{r.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6">
        <div className="glass-strong rounded-2xl p-5">
          <div className="mb-4 flex items-center gap-2">
            <BookMarked className="size-5 text-primary" />
            <h2 className="font-heading font-bold text-foreground">{t('admin.books_by_category')}</h2>
          </div>
          <div className="space-y-3">
            {stats.books_by_category.map((b) => (
              <CategoryBar key={b.category} category={b.category} count={b.count} max={maxCategory} language={language} />
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
