"use client"

import { useState } from "react"
import { Menu, Search, MoreHorizontal } from "lucide-react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useLanguage } from "@/lib/hooks/use-language"

interface PremiumHeaderProps {
  title?: string
  subtitle?: string
  online?: boolean
  onToggleSidebar?: () => void
  onSearch?: () => void
  onMenuAction?: (action: string) => void
}

export function PremiumHeader({
  title = "Bayan",
  subtitle = "Online",
  online = true,
  onToggleSidebar,
  onSearch,
  onMenuAction,
}: PremiumHeaderProps) {
  const [showMenu, setShowMenu] = useState(false)
  const { t } = useLanguage()

  const menuItems = [
    { id: "rename", label: t('bayan.rename_chat') },
    { id: "delete", label: t('bayan.delete_chat'), danger: true },
    { id: "share", label: t('bayan.share_chat') },
    { id: "export", label: t('bayan.export_chat') },
    { id: "archive", label: t('bayan.archive_chat') },
    { id: "clear", label: t('bayan.clear_conversation'), danger: true },
    { id: "pin", label: t('bayan.pin_conversation') },
  ]

  return (
    <>
      <header className="flex h-[70px] items-center justify-between border-b border-border bg-card px-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex size-10 items-center justify-center rounded-2xl text-muted-foreground transition-colors hover:bg-muted"
            aria-label={t('aria.open_sidebar')}
          >
            <Menu className="size-5" />
          </button>
        </div>

        <div className="flex flex-col items-center">
          <h1 className="text-sm font-semibold text-foreground">{title}</h1>
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="relative flex size-1.5">
              {online && (
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-70" />
              )}
              <span className={`relative inline-flex size-1.5 rounded-full ${online ? "bg-emerald-500" : "bg-muted-foreground/60"}`} />
            </span>
            {subtitle}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onSearch}
            className="flex size-10 items-center justify-center rounded-2xl text-muted-foreground transition-colors hover:bg-muted"
            aria-label={t('common.search')}
          >
            <Search className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => setShowMenu(true)}
            className="flex size-10 items-center justify-center rounded-2xl text-muted-foreground transition-colors hover:bg-muted"
            aria-label={t('aria.menu')}
          >
            <MoreHorizontal className="size-5" />
          </button>
        </div>
      </header>

      <Sheet open={showMenu} onOpenChange={setShowMenu}>
        <SheetContent side="bottom" className="bg-card p-6 pb-10">
          <SheetHeader className="mb-4">
            <SheetTitle className="text-lg font-bold text-foreground">
              {t('bayan.chat_options')}
            </SheetTitle>
          </SheetHeader>
          <div className="space-y-1">
            {menuItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => { onMenuAction?.(item.id); setShowMenu(false) }}
                className={`flex w-full items-center rounded-2xl px-4 py-3 text-sm font-medium transition-colors ${
                  item.danger
                    ? "text-destructive hover:bg-destructive/10"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
