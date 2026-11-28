"use client"

import { motion } from "framer-motion"
import { LayoutGrid, List, Search, ArrowDownUp } from "lucide-react"
import { cn } from "@/lib/utils"
import { useLanguage } from '@/lib/hooks/use-language'
import type { LibrarySort, LibraryTab, LibraryTabId, LibraryView } from "./types"

interface LibraryTabsProps {
  tabs: LibraryTab[]
  activeTab: LibraryTabId
  onTabChange: (id: LibraryTabId) => void
  view: LibraryView
  onViewChange: (view: LibraryView) => void
  sort: LibrarySort
  onSortChange: (sort: LibrarySort) => void
  search: string
  onSearchChange: (value: string) => void
}

export function LibraryTabs({
  tabs,
  activeTab,
  onTabChange,
  view,
  onViewChange,
  sort,
  onSortChange,
  search,
  onSearchChange,
}: LibraryTabsProps) {
  const { t } = useLanguage()
  const sortOptions: { value: LibrarySort; label: string }[] = [
    { value: "recent", label: t('library.sort_recent') },
    { value: "title", label: t('library.sort_title') },
    { value: "author", label: t('library.sort_author') },
    { value: "rating", label: t('library.sort_rating') },
  ]
  return (
    <div className="flex flex-col gap-3">
      {/* Tab bar */}
      <div
        role="tablist"
        aria-label={t('library.tab_label')}
        className="flex gap-1 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab
          // Labels come from the locale, not the store — the store only knows ids.
          const label = t(`library.tab_${tab.id}`)
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "relative shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                isActive ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isActive ? (
                <motion.span
                  layoutId="library-tab-indicator"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 -z-10 rounded-full bg-primary shadow-sm"
                />
              ) : null}
              {label}
            </button>
          )
        })}
      </div>

      {/* View controls */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Local search */}
        <div className="relative min-w-40 flex-1">
          <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('library.search_placeholder')}
            aria-label={t('library.search_label')}
            className="glass-surface w-full rounded-full py-2 pe-4 ps-9 text-sm text-card-foreground glass-text-strong outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
          />
        </div>

        {/* Sort dropdown */}
        <div className="relative">
          <ArrowDownUp className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value as LibrarySort)}
            aria-label={t('library.sort_label')}
            className="glass-surface appearance-none rounded-full py-2 pe-8 ps-9 text-sm font-medium text-card-foreground glass-text-strong outline-none focus:ring-2 focus:ring-ring"
          >
            {sortOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* View toggle */}
        <div className="glass-surface flex items-center gap-1 rounded-full p-1" role="group" aria-label={t('library.view_label')}>
          <ViewToggleButton
            active={view === "grid"}
            onClick={() => onViewChange("grid")}
            label={t('library.grid_view')}
          >
            <LayoutGrid className="size-4" />
          </ViewToggleButton>
          <ViewToggleButton
            active={view === "list"}
            onClick={() => onViewChange("list")}
            label={t('library.list_view')}
          >
            <List className="size-4" />
          </ViewToggleButton>
        </div>
      </div>
    </div>
  )
}

function ViewToggleButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean
  onClick: () => void
  label: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      className={cn(
        "relative flex size-8 items-center justify-center rounded-full transition-colors",
        active ? "text-secondary-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {active ? (
        <motion.span
          layoutId="library-view-indicator"
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
          className="absolute inset-0 -z-10 rounded-full bg-secondary"
        />
      ) : null}
      {children}
    </button>
  )
}
