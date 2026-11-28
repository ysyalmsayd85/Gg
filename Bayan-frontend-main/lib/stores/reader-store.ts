'use client'

import { create } from 'zustand'
import type { BookMeta, Bookmark, Chapter, HighlightAnchor, Note, ThemePreset } from '@/lib/types/reader'
import { themePresets } from '@/lib/types/reader'

const POSITION_KEY_PREFIX = 'bayan_reader_position_'
const ANCHORS_KEY_PREFIX = 'bayan_reader_anchors_'

export interface TranslationState {
  selectedText: string
  translatedText: string
  isTranslating: boolean
  error: string | null
  sourceLanguage?: string
  phonetic?: string
  partOfSpeech?: string
  definitions?: { meaning: string; context?: string; examples?: string[] }[]
  examples?: { sentence: string; translation?: string }[]
  alternatives?: { part_of_speech: string; meaning: string; context?: string }[]
  difficulty?: number
  root?: string
  audioUrls?: { american?: string; british?: string; slow?: string }
}

export interface ReaderStore {
  bookId: string | null
  bookMeta: BookMeta | null
  paragraphs: string[]
  /** Backend page number per paragraph (index-aligned); empty when unavailable. */
  pages: number[]
  chapters: Chapter[]
  bookmarks: Bookmark[]
  notes: Note[]
  presets: ThemePreset[]
  loading: boolean
  error: string | null
  translation: TranslationState

  setBookId: (id: string | null) => void
  setBookMeta: (meta: BookMeta) => void
  setParagraphs: (paragraphs: string[]) => void
  setPages: (pages: number[]) => void
  setChapters: (chapters: Chapter[]) => void
  setBookmarks: (bookmarks: Bookmark[]) => void
  setNotes: (notes: Note[]) => void
  setLoading: (v: boolean) => void
  setError: (e: string | null) => void
  setTranslation: (state: Partial<TranslationState>) => void
  clearTranslation: () => void

  addBookmark: (bookmark: Bookmark) => void
  removeBookmark: (id: string) => void
  updateBookmark: (id: string, patch: Partial<Bookmark>) => void
  addNote: (note: Note) => void
  removeNote: (id: string) => void
  updateNote: (id: string, patch: Partial<Note>) => void

  savePosition: (page: number, overrideId?: string) => void
  loadPosition: (overrideId?: string) => number
  readPosition: (bookId?: string) => { page: number; timestamp: number } | null
  saveNoteAnchor: (bookId: string, noteId: string, anchor: HighlightAnchor) => void
  loadNoteAnchors: (bookId: string) => Record<string, HighlightAnchor>
  removeNoteAnchor: (bookId: string, noteId: string) => void
}

export const useReaderStore = create<ReaderStore>((set, get) => ({
  bookId: null,
  bookMeta: null,
  paragraphs: [],
  pages: [],
  chapters: [],
  bookmarks: [],
  notes: [],
  presets: themePresets,
  loading: true,
  error: null,
  translation: { selectedText: '', translatedText: '', isTranslating: false, error: null },

  setBookId: (bookId) => set({ bookId }),
  setBookMeta: (bookMeta) => set({ bookMeta }),
  setParagraphs: (paragraphs) => set({ paragraphs }),
  setPages: (pages) => set({ pages }),
  setChapters: (chapters) => set({ chapters }),
  setBookmarks: (bookmarks) => set({ bookmarks }),
  setNotes: (notes) => set({ notes }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),

  setTranslation: (state) =>
    set((s) => ({ translation: { ...s.translation, ...state } })),

  clearTranslation: () =>
    set({ translation: { selectedText: '', translatedText: '', isTranslating: false, error: null } }),

  addBookmark: (bookmark) =>
    set((s) => ({ bookmarks: [...s.bookmarks, bookmark] })),

  removeBookmark: (id) =>
    set((s) => ({ bookmarks: s.bookmarks.filter((b) => b.id !== id) })),

  updateBookmark: (id, patch) =>
    set((s) => ({ bookmarks: s.bookmarks.map((b) => (b.id === id ? { ...b, ...patch } : b)) })),

  addNote: (note) =>
    set((s) => ({ notes: [...s.notes, note] })),

  removeNote: (id) =>
    set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),

  updateNote: (id, patch) =>
    set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)) })),

  savePosition: (page, overrideId) => {
    const id = overrideId || get().bookId
    if (!id) return
    try {
      localStorage.setItem(
        POSITION_KEY_PREFIX + id,
        JSON.stringify({ page, timestamp: Date.now() }),
      )
    } catch { /* ignore */ }
  },

  loadPosition: (overrideId?: string) => {
    const id = overrideId || get().bookId
    if (!id) return 1
    return get().readPosition(id)?.page ?? 1
  },

  readPosition: (bookId) => {
    if (!bookId) return null
    try {
      const raw = localStorage.getItem(POSITION_KEY_PREFIX + bookId)
      if (!raw) return null
      const data = JSON.parse(raw) as { page: number; timestamp: number }
      return typeof data.page === 'number' && data.page > 0
        ? { page: data.page, timestamp: typeof data.timestamp === 'number' ? data.timestamp : 0 }
        : null
    } catch {
      return null
    }
  },

  // Anchors now persist on the backend (Stage 5.15: reader_note_anchors +
  // CRUD endpoints; notes carry their anchor on GET/POST/PATCH). This
  // localStorage cache is a legacy/offline fallback only — the hook's
  // mergeLocalAnchors fills gaps for notes the server does not know about yet.
  saveNoteAnchor: (bookId, noteId, anchor) => {
    try {
      const raw = localStorage.getItem(ANCHORS_KEY_PREFIX + bookId)
      const anchors = raw ? (JSON.parse(raw) as Record<string, HighlightAnchor>) : {}
      anchors[noteId] = anchor
      localStorage.setItem(ANCHORS_KEY_PREFIX + bookId, JSON.stringify(anchors))
    } catch { /* ignore */ }
  },

  loadNoteAnchors: (bookId) => {
    try {
      const raw = localStorage.getItem(ANCHORS_KEY_PREFIX + bookId)
      if (!raw) return {}
      const parsed = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object') return {}
      const anchors: Record<string, HighlightAnchor> = {}
      for (const [noteId, anchor] of Object.entries(parsed as Record<string, HighlightAnchor>)) {
        if (
          anchor &&
          typeof anchor.paragraph_index === 'number' &&
          typeof anchor.start_offset === 'number' &&
          typeof anchor.end_offset === 'number'
        ) {
          anchors[noteId] = anchor
        }
      }
      return anchors
    } catch {
      return {}
    }
  },

  removeNoteAnchor: (bookId, noteId) => {
    try {
      const raw = localStorage.getItem(ANCHORS_KEY_PREFIX + bookId)
      if (!raw) return
      const anchors = JSON.parse(raw) as Record<string, HighlightAnchor>
      if (!(noteId in anchors)) return
      delete anchors[noteId]
      localStorage.setItem(ANCHORS_KEY_PREFIX + bookId, JSON.stringify(anchors))
    } catch { /* ignore */ }
  },
}))