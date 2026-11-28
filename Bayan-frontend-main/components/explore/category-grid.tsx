'use client'

import { useCallback, useRef } from 'react'
import { motion } from 'framer-motion'
import { type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { getCategoryIcon } from '@/lib/data/category-icon-map'
import type { Category } from '@/lib/types/explore'

type CategoryCardProps = {
  category: Category
  onSelect?: (id: string) => void
  featured?: boolean
  index?: number
}

export function CategoryCard({ category, onSelect, featured, index = 0 }: CategoryCardProps) {
  const { t, language } = useLanguage()
  const Icon: LucideIcon = getCategoryIcon(category.icon)
  return (
    <motion.button
      type="button"
      role="option"
      aria-label={category.name}
      onClick={() => onSelect?.(category.id)}
      variants={{
        hidden: { opacity: 0, y: 24, scale: 0.95 },
        show: { opacity: 1, y: 0, scale: 1 },
      }}
      transition={{ type: 'spring', stiffness: 300, damping: 20, delay: index * 0.03 }}
      className={cn(
        'group relative flex items-center gap-3 rounded-2xl bg-card text-start shadow-sm ring-1 ring-border/60 transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-1.5 hover:scale-[1.02] hover:shadow-lg active:scale-[0.97]',
        'hc:ring-2 hc:ring-foreground/30 hc:border-foreground/20',
        featured ? 'flex-col p-6 sm:gap-4' : 'p-4',
      )}
      style={{
        '--category-glow': category.bg,
      } as React.CSSProperties}
    >
      <span
        className={cn(
          'grid shrink-0 place-items-center rounded-xl transition-all duration-300 group-hover:scale-110 group-hover:shadow-md',
          featured ? 'size-16' : 'size-12',
        )}
        style={{ backgroundColor: category.bg, color: category.fg }}
      >
        <Icon className={featured ? 'size-8' : 'size-6'} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={cn(
          'truncate font-heading font-bold text-card-foreground',
          featured ? 'text-lg' : 'text-[0.95rem]',
        )}>
          {category.name}
        </span>
        <span className="text-xs text-muted-foreground">
          {t('explore.book_count', { count: category.bookCount.toLocaleString(getIntlLocale(language)) })}
        </span>
      </span>
    </motion.button>
  )
}

type CategoryGridProps = {
  categories: Category[]
  onSelect?: (id: string) => void
  className?: string
  variant?: 'grid' | 'bento'
}

export function CategoryGrid({ categories, onSelect, className, variant = 'grid' }: CategoryGridProps) {
  const gridRef = useRef<HTMLDivElement>(null)
  const { t, direction } = useLanguage()
  const isRTL = direction === 'rtl'

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    const grid = gridRef.current
    if (!grid) return
    const buttons = grid.querySelectorAll<HTMLButtonElement>('button[role="option"]')
    const current = document.activeElement
    const idx = Array.from(buttons).indexOf(current as HTMLButtonElement)
    if (idx === -1) return

    let next = -1
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length
    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault()
        next = isRTL ? idx - 1 : idx + 1
        break
      case 'ArrowLeft':
        e.preventDefault()
        next = isRTL ? idx + 1 : idx - 1
        break
      case 'ArrowDown':
        e.preventDefault()
        next = idx + cols
        break
      case 'ArrowUp':
        e.preventDefault()
        next = idx - cols
        break
      case 'Home':
        e.preventDefault()
        next = 0
        break
      case 'End':
        e.preventDefault()
        next = buttons.length - 1
        break
    }
    if (next >= 0 && next < buttons.length) {
      buttons[next]?.focus()
    }
  }, [isRTL])

  const renderCards = (items: Category[], startIndex = 0) =>
    items.map((category, i) => (
      <CategoryCard key={category.id} category={category} onSelect={onSelect} index={startIndex + i} />
    ))

  if (variant === 'bento') {
    const [first, ...rest] = categories
    return (
      <motion.div
        ref={gridRef}
        role="listbox"
        aria-label={t('aria.book_categories')}
        onKeyDown={handleKeyDown}
        variants={{
          hidden: {},
          show: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } },
        }}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: '-80px' }}
        className={cn('grid grid-cols-2 gap-3 sm:grid-cols-4', className)}
      >
        {first && (
          <div className="col-span-2 sm:col-span-2 sm:row-span-2">
            <CategoryCard category={first} onSelect={onSelect} featured />
          </div>
        )}
        {renderCards(rest, 1)}
      </motion.div>
    )
  }

  return (
    <motion.div
      ref={gridRef}
      role="listbox"
      aria-label={t('aria.book_categories')}
      onKeyDown={handleKeyDown}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: 0.05 } },
      }}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-80px' }}
      className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3', className)}
    >
      {renderCards(categories)}
    </motion.div>
  )
}
