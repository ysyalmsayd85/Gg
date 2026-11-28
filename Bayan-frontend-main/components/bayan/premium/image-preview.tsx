"use client"

import Image from "next/image"
import { X, Loader2 } from "lucide-react"
import type { ChatImage } from "../types"
import { useLanguage } from "@/lib/hooks/use-language"

interface PendingImage {
  tempId: string
  file?: File
  preview: string
  uploading?: boolean
  error?: boolean
  uploaded?: ChatImage
}

interface ImagePreviewProps {
  images: PendingImage[]
  onRemove: (tempId: string) => void
}

export function ImagePreview({ images, onRemove }: ImagePreviewProps) {
  // D4-chat: was a hardcoded English "Remove image".
  const { t } = useLanguage()
  if (images.length === 0) return null

  return (
    <div className="flex gap-2 overflow-x-auto px-1 py-1">
      {images.map((img) => (
        <div
          key={img.tempId}
          className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-border bg-muted"
        >
          {img.uploading ? (
            <div className="flex size-full items-center justify-center">
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            </div>
          ) : img.error ? (
            // D3: this was a bare "!" glyph. It carried no accessible text, so a
            // screen-reader user learned only that "some image failed" — never
            // which one or why — and the thumbnail looked like an empty tile.
            // Announced state + reason, and labelled for AT.
            <div
              role="img"
              aria-label={t('bayan.image_upload_error')}
              className="flex size-full items-center justify-center text-[10px] font-semibold text-destructive"
            >
              !
            </div>
          ) : (
            <Image
              src={img.preview}
              alt={img.file?.name || t('bayan.image_uploaded_alt')}
              fill
              sizes="64px"
              className="object-cover"
              unoptimized
            />
          )}
          <button
            type="button"
            onClick={() => onRemove(img.tempId)}
            className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-foreground/80 text-background shadow-sm transition-opacity hover:bg-foreground"
            aria-label={t('aria.remove_image')}
          >
            <X className="size-3" />
          </button>
        </div>
      ))}
    </div>
  )
}

export type { PendingImage }
