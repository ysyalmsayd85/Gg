"use client"

import { AnimatePresence, motion } from "framer-motion"
import { X, FolderPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useLanguage } from '@/lib/hooks/use-language'

interface CreateCollectionModalProps {
  open: boolean
  name: string
  description: string
  onNameChange: (value: string) => void
  onDescriptionChange: (value: string) => void
  onSave: () => void
  onCancel: () => void
  error?: string | null
}

export function CreateCollectionModal({
  open,
  name,
  description,
  onNameChange,
  onDescriptionChange,
  onSave,
  onCancel,
  error,
}: CreateCollectionModalProps) {
  const { t } = useLanguage()
  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-collection-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
            className="absolute inset-0 bg-foreground/40 backdrop-blur-sm"
          />

          {/* Panel */}
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 340, damping: 30 }}
            className="glass-surface relative z-10 w-full max-w-md rounded-3xl p-6 shadow-xl"
          >
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <FolderPlus className="size-5" />
                </div>
                <h2 id="create-collection-title" className="text-lg font-bold text-foreground glass-text-strong">
                  {t('library.create_collection')}
                </h2>
              </div>
              <button
                type="button"
                onClick={onCancel}
                aria-label={t('common.close')}
                className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                onSave()
              }}
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <label htmlFor="collection-name" className="text-sm font-semibold text-foreground glass-text-strong">
                  {t('library.collection_name')}
                </label>
                <input
                  id="collection-name"
                  value={name}
                  onChange={(e) => onNameChange(e.target.value)}
                  placeholder={t('library.collection_name_placeholder')}
                  autoFocus
                  className="rounded-xl border border-input bg-background px-4 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="collection-desc" className="text-sm font-semibold text-foreground">
                  {t('library.collection_description')} <span className="font-normal text-muted-foreground">{t('library.collection_desc_optional')}</span>
                </label>
                <textarea
                  id="collection-desc"
                  value={description}
                  onChange={(e) => onDescriptionChange(e.target.value)}
                  placeholder={t('library.collection_desc_placeholder')}
                  rows={3}
                  className="resize-none rounded-xl border border-input bg-background px-4 py-2.5 text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {error}
                </p>
              )}

              <div className="mt-2 flex items-center justify-end gap-2">
                <Button type="button" variant="ghost" onClick={onCancel} className="rounded-full">
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={!name.trim()} className="rounded-full">
                  {t('common.save')}
                </Button>
              </div>
            </form>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  )
}
