'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { YearRangeSlider } from './year-range-slider'
import type { CategoryNode, LanguageOption } from '@/lib/types/explore'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet'

type AdvancedFilterDrawerProps = {
  open: boolean
  onClose: () => void
  categoryTree: CategoryNode[]
  selectedCategories: string[]
  onToggleCategory: (id: string) => void
  languageOptions: LanguageOption[]
  selectedLanguages: string[]
  onToggleLanguage: (id: string) => void
  yearBounds: { min: number; max: number }
  yearRange: [number, number]
  onYearRangeChange: (value: [number, number]) => void
  onApply?: () => void
  onReset?: () => void
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-heading text-sm font-bold text-foreground glass-text-strong">{title}</h3>
      {children}
    </section>
  )
}

function TreeRow({
  node,
  depth,
  selected,
  onToggle,
}: {
  node: CategoryNode
  depth: number
  selected: string[]
  onToggle: (id: string) => void
}) {
  const { t, language } = useLanguage()
  const [expanded, setExpanded] = useState(depth === 0)
  const hasChildren = !!node.children?.length
  const isChecked = selected.includes(node.id)

  return (
    <div className="flex flex-col">
      <div
        className="flex items-center gap-2 rounded-xl py-1.5 pe-2"
        style={{ paddingInlineStart: `${depth * 1}rem` }}
      >
        <button
          type="button"
          onClick={() => onToggle(node.id)}
          className="flex flex-1 items-center gap-2.5 text-start"
        >
          <span
            className={cn(
              'grid size-5 place-items-center rounded-md border transition-colors',
              isChecked
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card',
            )}
          >
            {isChecked && <Check className="size-3.5" />}
          </span>
          <span className="text-sm text-foreground glass-text-strong">{node.name}</span>
          {node.count > 0 && (
            <span className="text-xs text-muted-foreground glass-text">
              ({node.count.toLocaleString(getIntlLocale(language))})
            </span>
          )}
        </button>
        {hasChildren && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? t('explore.collapse') : t('explore.expand')}
            className="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-accent"
          >
            <ChevronDown
              className={cn('size-4 transition-transform', expanded && 'rotate-180')}
            />
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {hasChildren && expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            {node.children!.map((child) => (
              <TreeRow
                key={child.id}
                node={child}
                depth={depth + 1}
                selected={selected}
                onToggle={onToggle}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function AdvancedFilterDrawer({
  open,
  onClose,
  categoryTree,
  selectedCategories,
  onToggleCategory,
  languageOptions,
  selectedLanguages,
  onToggleLanguage,
  yearBounds,
  yearRange,
  onYearRangeChange,
  onApply,
  onReset,
}: AdvancedFilterDrawerProps) {
  const { t } = useLanguage()
  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <SheetContent side="bottom" className="glass-strong max-h-[88vh] max-w-2xl">
        <SheetHeader>
          <SheetTitle className="font-heading text-lg font-bold text-foreground glass-text-strong">
            {t('explore.advanced_filters')}
          </SheetTitle>
        </SheetHeader>

        <div className="no-scrollbar flex flex-col gap-6 overflow-y-auto px-5 pb-4">
          <Section title={t('nav.categories')}>
            <div className="flex flex-col">
              {categoryTree.map((node) => (
                <TreeRow
                  key={node.id}
                  node={node}
                  depth={0}
                  selected={selectedCategories}
                  onToggle={onToggleCategory}
                />
              ))}
            </div>
          </Section>

          <Section title={t('settings.language')}>
            <div className="flex flex-wrap gap-2">
              {languageOptions.map((lang) => {
                const active = selectedLanguages.includes(lang.id)
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => onToggleLanguage(lang.id)}
                    aria-pressed={active}
                    className={cn(
                      'rounded-full border px-4 py-1.5 text-sm font-medium transition-all',
                      active
                        ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                        : 'border-border bg-card text-foreground hover:border-primary/50',
                    )}
                  >
                    {lang.label}
                  </button>
                )
              })}
            </div>
          </Section>

          <Section title={t('book.pub_year')}>
            <YearRangeSlider
              min={yearBounds.min}
              max={yearBounds.max}
              value={yearRange}
              onChange={onYearRangeChange}
            />
          </Section>
        </div>

        <SheetFooter className="flex-row gap-3 border-t border-border/60 px-5 py-4">
          <Button variant="outline" size="lg" className="flex-1" onClick={onReset}>
            {t('explore.reset')}
          </Button>
          <Button
            size="lg"
            className="flex-[2] bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={onApply}
          >
            {t('explore.show_results')}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
