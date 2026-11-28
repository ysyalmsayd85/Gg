"use client"

import { useRef, useState, useCallback } from "react"
import { ImagePlus, Loader2 } from "lucide-react"
import { chatApi, type ImageUploadResponse } from "@/lib/api/chat"
import { useLanguage } from "@/lib/hooks/use-language"

interface ImageUploadButtonProps {
  onUpload: (image: ImageUploadResponse) => void
  onError?: (message: string) => void
  disabled?: boolean
  maxFileSizeBytes?: number
}

const DEFAULT_MAX_SIZE = 10 * 1024 * 1024

export function ImageUploadButton({
  onUpload,
  onError,
  disabled = false,
  maxFileSizeBytes = DEFAULT_MAX_SIZE,
}: ImageUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const { t } = useLanguage()

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (!file) return
      e.target.value = ""

      if (file.size > maxFileSizeBytes) {
        onError?.(t("bayan.image_too_large") || "Image is too large")
        return
      }

      if (!file.type.startsWith("image/")) {
        onError?.(t("bayan.image_invalid_type") || "Invalid file type")
        return
      }

      setUploading(true)
      try {
        const result = await chatApi.uploadImage(file)
        onUpload(result)
      } catch (err) {
        onError?.(
          (err instanceof Error ? err.message : null) ||
            t("bayan.image_upload_error") ||
            "Failed to upload image",
        )
      } finally {
        setUploading(false)
      }
    },
    [onUpload, onError, maxFileSizeBytes, t],
  )

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || uploading}
        className="flex size-10 shrink-0 items-center justify-center rounded-full transition-colors text-muted-foreground hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed"
        aria-label={t("aria.upload_image")}
      >
        {uploading ? (
          <Loader2 className="size-5 animate-spin" />
        ) : (
          <ImagePlus className="size-5" />
        )}
      </button>
    </>
  )
}
