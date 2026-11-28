'use client'

import { useLanguage } from '@/lib/hooks/use-language'

export function SearchBarRow({
  query,
  onQueryChange,
  matchCount,
  activeIndex,
  onGoToPrevMatch,
  onGoToNextMatch,
  onClose,
}: {
  query: string
  onQueryChange: (q: string) => void
  matchCount?: number
  activeIndex?: number
  onGoToPrevMatch?: () => void
  onGoToNextMatch?: () => void
  onClose: () => void
}) {
  // D4-chat: these four labels were hardcoded English, so a screen reader in
  // any other locale announced "Previous match"/"Next match"/"Close search".
  const { t } = useLanguage()
  const hasMatches = (matchCount ?? 0) > 0
  return (
    <div className="flex items-center gap-2 border-b border-border bg-card px-4 py-2">
      <input
        type="text"
        autoFocus
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder={t('aria.search_placeholder')}
        className="flex-1 rounded-xl bg-muted px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40"
      />
      {query.trim() && (
        <span data-testid="search-counter" className="text-xs tabular-nums text-muted-foreground" dir="ltr">
          {hasMatches ? `${(activeIndex ?? 0) + 1}/${matchCount}` : '0/0'}
        </span>
      )}
      <button onClick={onGoToPrevMatch} className="rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-muted" aria-label={t('aria.previous_match')}>&#9650;</button>
      <button onClick={onGoToNextMatch} className="rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-muted" aria-label={t('aria.next_match')}>&#9660;</button>
      <button onClick={() => { onClose(); onQueryChange('') }} className="rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-muted" aria-label={t('aria.close_search')}>X</button>
    </div>
  )
}
