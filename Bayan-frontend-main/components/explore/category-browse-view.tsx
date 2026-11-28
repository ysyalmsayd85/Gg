'use client'

import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { ArrowRight, type LucideIcon } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { getCategoryIcon } from '@/lib/data/category-icon-map'
import { getCategoryColors } from '@/lib/data/category-colors'
import type { CategoryNode } from '@/lib/types/explore'

export function CategoryBrowseView({ node }: { node: CategoryNode }) {
  const { t, language } = useLanguage()
  const router = useRouter()
  const children = node.children ?? []

  return (
    <main className="mx-auto min-h-dvh w-full max-w-5xl px-4 py-6 sm:px-6">
      <button
        type="button"
        onClick={() => router.push('/explore')}
        aria-label={t('explore.back_to_browse')}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowRight className="size-4" />
        {t('explore.back_to_browse')}
      </button>

      <h1 className="mb-8 font-heading text-2xl font-extrabold text-foreground">
        {node.name}
      </h1>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3">
        {children.map((child, i) => {
          const colors = getCategoryColors(child.name)
          const Icon: LucideIcon = getCategoryIcon(colors.icon)
          return (
            <motion.button
              key={child.id}
              type="button"
              onClick={() => router.push(`/explore?category=${child.id}`)}
              aria-label={child.name}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04, type: 'spring', stiffness: 300, damping: 20 }}
              className="group relative flex items-center gap-3 overflow-hidden rounded-2xl bg-card p-4 text-start shadow-sm ring-1 ring-border/60 transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-1.5 hover:scale-[1.02] hover:shadow-lg active:scale-[0.97]"
              style={{
                '--hover-glow': colors.bg,
              } as React.CSSProperties}
            >
              <span
                className="grid size-12 shrink-0 place-items-center rounded-xl transition-all duration-300 group-hover:scale-110 group-hover:shadow-md"
                style={{ backgroundColor: child.bg || colors.bg, color: child.fg || colors.fg }}
              >
                <Icon className="size-6" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-heading text-[0.95rem] font-bold text-card-foreground">
                  {child.name}
                </span>
                {child.count > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {t('explore.book_count', { count: child.count.toLocaleString(getIntlLocale(language)) })}
                  </span>
                )}
              </span>
            </motion.button>
          )
        })}
      </div>
    </main>
  )
}
