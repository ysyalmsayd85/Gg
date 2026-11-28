'use client'

import { BookOpen, Clock, CheckCircle2, Sparkles } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import type { VocabularyStats } from '@/lib/types/vocabulary'

interface VocabularyStatsBarProps {
  stats: VocabularyStats
}

export function VocabularyStatsBar({ stats }: VocabularyStatsBarProps) {
  const { t } = useLanguage()

  const items = [
    {
      icon: BookOpen,
      value: stats.total,
      label: t('vocab.stats_total') ?? 'Total',
      color: 'text-primary',
    },
    {
      icon: Clock,
      value: stats.due,
      label: t('vocab.stats_due') ?? 'Due',
      color: 'text-orange-500',
    },
    {
      icon: CheckCircle2,
      value: stats.mastered,
      label: t('vocab.stats_mastered') ?? 'Mastered',
      color: 'text-green-500',
    },
    {
      icon: Sparkles,
      value: stats.new,
      label: t('vocab.stats_new') ?? 'New',
      color: 'text-blue-500',
    },
  ]

  return (
    <div className="grid grid-cols-4 gap-2">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex flex-col items-center gap-1 rounded-xl bg-muted/50 px-2 py-3"
        >
          <item.icon className={`size-4 ${item.color}`} />
          <span className="text-lg font-bold tabular-nums">{item.value}</span>
          <span className="text-[10px] text-muted-foreground">{item.label}</span>
        </div>
      ))}
    </div>
  )
}
