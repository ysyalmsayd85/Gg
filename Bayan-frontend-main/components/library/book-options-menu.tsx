"use client"

import { BookOpen, FolderPlus, MoreVertical, Trash2, Download } from "lucide-react"
import { useLanguage } from '@/lib/hooks/use-language'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import type { LibraryBook } from "./types"

interface BookOptionsMenuProps {
  book: LibraryBook
  /**
   * 'overlay' renders a floating span trigger that is safe to nest inside the
   * grid card's native <button>; 'button' renders a round icon button for
   * list rows.
   */
  variant?: "overlay" | "button"
  className?: string
  onOpen?: (book: LibraryBook) => void
  onAddToCollection?: (book: LibraryBook) => void
  onRemove?: (book: LibraryBook) => void
  onRemoveDownload?: (book: LibraryBook) => void
}

export function BookOptionsMenu({
  book,
  variant = "button",
  className,
  onOpen,
  onAddToCollection,
  onRemove,
  onRemoveDownload,
}: BookOptionsMenuProps) {
  const { t } = useLanguage()

  const triggerClassName =
    className ??
    (variant === "overlay"
      ? "glass-surface absolute left-2 top-2 flex size-7 items-center justify-center rounded-full text-card-foreground opacity-0 shadow transition-opacity group-hover:opacity-100 focus:opacity-100"
      : "flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground")

  const stopPropagation = (e: React.SyntheticEvent) => e.stopPropagation()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t('book.options_label')}
        onClick={stopPropagation}
        onKeyDown={stopPropagation}
        render={
          variant === "overlay" ? (
            <span
              role="button"
              tabIndex={0}
              className={triggerClassName}
            />
          ) : (
            <button type="button" className={triggerClassName} />
          )
        }
      >
        <MoreVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="w-48 min-w-0">
        {onOpen && (
          <DropdownMenuItem onClick={() => onOpen(book)}>
            <BookOpen className="size-4" />
            {t('common.open')}
          </DropdownMenuItem>
        )}
        {onAddToCollection && (
          <DropdownMenuItem onClick={() => onAddToCollection(book)}>
            <FolderPlus className="size-4" />
            {t('library.add_to_collection')}
          </DropdownMenuItem>
        )}
        {onRemoveDownload && book.downloaded && (
          <DropdownMenuItem onClick={() => onRemoveDownload(book)}>
            <Download className="size-4" />
            {t('library.remove_download')}
          </DropdownMenuItem>
        )}
        {onRemove && (
          <>
            {(onOpen || onAddToCollection || (onRemoveDownload && book.downloaded)) && <DropdownMenuSeparator />}
            <DropdownMenuItem variant="destructive" onClick={() => onRemove(book)}>
              <Trash2 className="size-4" />
              {t('library.remove_book')}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
