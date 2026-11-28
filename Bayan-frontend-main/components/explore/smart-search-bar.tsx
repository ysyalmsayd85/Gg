'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Search, X, Clock, BookText, User, Tag, SlidersHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'
import type { SearchSuggestion } from '@/lib/types/explore'

type SmartSearchBarProps = {
  value: string
  onChange: (value: string) => void
  suggestions: SearchSuggestion[]
  recentSearches: string[]
  onSearch?: (query: string) => void
  onOpenFilters?: () => void
  placeholder?: string
}

const typeMeta = {
  book: { icon: BookText, label: 'explore.type_book' },
  author: { icon: User, label: 'explore.type_author' },
  category: { icon: Tag, label: 'explore.type_category' },
} as const

export function SmartSearchBar({
  value,
  onChange,
  suggestions,
  recentSearches,
  onSearch,
  onOpenFilters,
  placeholder,
}: SmartSearchBarProps) {
  const { t } = useLanguage()
  placeholder ??= t('explore.search_placeholder')
  const [focused, setFocused] = useState(false)
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (blurTimer.current) clearTimeout(blurTimer.current)
    }
  }, [])

  const filtered = value.trim()
    ? suggestions.filter((s) => s.label.includes(value.trim()))
    : suggestions

  const open = focused
  const showRecent = value.trim().length === 0 && recentSearches.length > 0

  const handleBlur = () => {
    blurTimer.current = setTimeout(() => setFocused(false), 120)
  }
  const cancelBlur = () => {
    if (blurTimer.current) clearTimeout(blurTimer.current)
  }

  const submit = (query: string) => {
    onChange(query)
    onSearch?.(query)
    setFocused(false)
  }

  // Enter must submit what is in the DOM right now, not the `value` captured by
  // this render. `onChange` pushes text up into a parent state via
  // startTransition, so a keystroke followed immediately by Enter (fast typist,
  // autofill/paste, or a scripted Enter) can still see the previous render's
  // value here and submit "" — which the parent treats as "nothing to search"
  // and silently drops, leaving the URL unchanged. Reading e.currentTarget
  // closes that window.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit(e.currentTarget.value)
    }
  }

  return (
    <div className="relative w-full">
      <motion.div
        animate={{ scale: open ? 1.01 : 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
        className={cn(
          'glass-strong flex items-center gap-2 rounded-2xl px-3 py-2.5 shadow-sm transition-all duration-300',
          open
            ? 'ring-2 shadow-lg'
            : 'ring-1 ring-border/60',
        )}
        style={
          open
            ? { boxShadow: '0 0 0 2px var(--primary), 0 0 20px -4px color-mix(in oklch, var(--primary) 40%, transparent)' } as React.CSSProperties
            : undefined
        }
      >
        <Search className="size-5 shrink-0 text-muted-foreground" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent text-[0.95rem] text-foreground outline-none placeholder:text-muted-foreground"
          aria-label={t('common.search')}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label={t('explore.clear_search')}
            className="grid size-7 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        )}
        <span className="mx-0.5 h-6 w-px bg-border" aria-hidden />
        <button
          type="button"
          onClick={onOpenFilters}
          aria-label={t('explore.advanced_filters')}
          className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition-transform hover:scale-105 active:scale-95"
        >
          <SlidersHorizontal className="size-4" />
        </button>
      </motion.div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            onMouseDown={cancelBlur}
            role="listbox"
            aria-label={t('explore.suggestions') ?? 'Search suggestions'}
            aria-live="polite"
            aria-atomic="false"
            className="glass-strong absolute inset-x-0 top-[calc(100%+0.5rem)] z-40 overflow-hidden rounded-2xl p-2 shadow-xl"
          >
            {showRecent ? (
              <div className="flex flex-col">
                <p className="px-3 py-1.5 text-xs font-semibold text-muted-foreground glass-text">
                  {t('explore.recent_searches')}
                </p>
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    role="option"
                    onClick={() => submit(term)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm text-foreground transition-colors hover:bg-accent"
                  >
                    <Clock className="size-4 text-muted-foreground" />
                    {term}
                  </button>
                ))}
              </div>
            ) : filtered.length > 0 ? (
              <div className="flex flex-col">
                <p className="px-3 py-1.5 text-xs font-semibold text-muted-foreground glass-text">
                  {t('explore.suggestions')}
                </p>
                {filtered.map((s) => {
                  const Meta = typeMeta[s.type]
                  const Icon = Meta.icon
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="option"
                      onClick={() => submit(s.label)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm text-foreground transition-colors hover:bg-accent"
                    >
                      <span className="grid size-8 place-items-center rounded-lg bg-accent text-primary">
                        <Icon className="size-4" />
                      </span>
                      <span className="flex-1 truncate">{s.label}</span>
                      <span className="text-xs text-muted-foreground glass-text">{t(Meta.label)}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground glass-text">
                {t('explore.no_matching_results')}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
