export type ReaderTheme = 'day' | 'night' | 'warm' | 'cool'

export interface ThemePreset {
  id: ReaderTheme
  label: string
  swatchBg: string
  swatchFg: string
}

export const themePresets: ThemePreset[] = [
  { id: 'day', label: 'reader.day_mode', swatchBg: '#ffffff', swatchFg: '#1e293b' },
  { id: 'night', label: 'reader.night_mode', swatchBg: '#0f1620', swatchFg: '#e2e8f0' },
  { id: 'warm', label: 'reader.warm_mode', swatchBg: '#f6ecd9', swatchFg: '#4a3b28' },
  { id: 'cool', label: 'reader.cool_mode', swatchBg: '#e8f1f5', swatchFg: '#22333f' },
]

export interface ReaderThemeColors {
  bg: string
  surface: string
  text: string
  muted: string
  border: string
}

export const themeColors: Record<ReaderTheme, ReaderThemeColors> = {
  day: { bg: '#ffffff', surface: '#f8fafc', text: '#1e293b', muted: '#64748b', border: '#e2e8f0' },
  night: { bg: '#0f1620', surface: '#1a2332', text: '#e2e8f0', muted: '#94a3b8', border: '#2a3646' },
  warm: { bg: '#f6ecd9', surface: '#efe2c8', text: '#4a3b28', muted: '#8a7a5f', border: '#e0cfac' },
  cool: { bg: '#e8f1f5', surface: '#dbe9f0', text: '#22333f', muted: '#5a7280', border: '#c4dae4' },
}

export interface Chapter {
  title: string
  start_index: number
}

export interface Bookmark {
  id: string
  page: number
  label: string
  savedAt: string
}

export interface HighlightAnchor {
  paragraph_index: number
  start_offset: number
  end_offset: number
}

export const HIGHLIGHT_COLORS = ['#f59e0b', '#22c55e', '#38bdf8', '#a78bfa', '#f472b6'] as const

export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number]

export const DEFAULT_HIGHLIGHT_COLOR: HighlightColor = HIGHLIGHT_COLORS[0]

export function isKnownHighlightColor(color: string): color is HighlightColor {
  return (HIGHLIGHT_COLORS as readonly string[]).includes(color)
}

export interface Note {
  id: string
  page: number
  quote: string
  note?: string
  color: string
  createdAt: string
  anchor?: HighlightAnchor
}

export interface BookMeta {
  title: string
  author: string
  currentPage: number
  totalPages: number
}
