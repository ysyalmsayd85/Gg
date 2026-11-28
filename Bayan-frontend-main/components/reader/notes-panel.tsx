"use client"

import { Highlighter, StickyNote, X } from "lucide-react"
import { useLanguage } from "@/lib/hooks/use-language"
import type { Note } from "@/lib/types/reader"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { EmptyState } from "@/components/ui/empty-state"

interface NotesPanelProps {
  open: boolean
  notes: Note[]
  onClose?: () => void
  onSelect?: (note: Note) => void
  onRemove?: (id: string) => void
}

export function NotesPanel({ open, notes, onClose, onSelect, onRemove }: NotesPanelProps) {
  const { t, direction } = useLanguage()
  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose?.()}>
      <SheetContent side={direction === 'rtl' ? 'right' : 'left'} dir={direction} className="w-[86%] max-w-sm p-0">
        <SheetHeader className="border-b border-border px-4 py-4">
          <div className="flex items-center gap-2">
            <Highlighter className="size-5 text-secondary" />
            <SheetTitle className="text-base font-bold text-card-foreground">
              {t('reader.highlights_and_notes')}
            </SheetTitle>
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {notes.length}
            </span>
          </div>
        </SheetHeader>

        <div className="reader-scroll flex-1 overflow-y-auto p-3">
          {notes.length === 0 ? (
            <EmptyState icon={<Highlighter className="size-8" />} description={t('reader.empty_notes')} />
          ) : (
            <ul className="flex flex-col gap-3">
              {notes.map((note) => (
                <li key={note.id}>
                  <div className="group relative overflow-hidden rounded-2xl border border-border bg-background/40 p-3">
                    <span
                      className="absolute inset-y-0 right-0 w-1.5"
                      style={{ background: note.color }}
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      onClick={() => onSelect?.(note)}
                      className="block w-full pr-3 text-right"
                    >
                      <span className="mb-2 flex items-center justify-between">
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {t('reader.page') + ' ' + note.page}
                        </span>
                        <span className="text-[11px] text-muted-foreground">{note.createdAt}</span>
                      </span>
                      <span
                        className="block rounded-lg px-2 py-1.5 text-sm leading-relaxed text-card-foreground"
                        style={{ background: `${note.color}1a` }}
                      >
                        {`«${note.quote}»`}
                      </span>
                      {note.note && (
                        <span className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                          <StickyNote className="mt-0.5 size-3.5 shrink-0" />
                          {note.note}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove?.(note.id)}
                      aria-label={t('reader.remove_note')}
                      className="absolute bottom-2 left-2 flex size-7 items-center justify-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
