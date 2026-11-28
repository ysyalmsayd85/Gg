"use client"

import { AnimatePresence, motion } from "framer-motion"
import { Pause, Play, Square, X } from "lucide-react"
import { useLanguage } from "@/lib/hooks/use-language"
import type { AudioSpeed } from "@/lib/hooks/use-audio-pronunciation"

interface AudioControlsProps {
  open: boolean
  isPlaying: boolean
  currentText: string
  speed: AudioSpeed
  speedOptions: readonly AudioSpeed[]
  onPlayPause: () => void
  onStop: () => void
  onSpeedChange: (speed: AudioSpeed) => void
  onClose: () => void
}

export function AudioControls({
  open,
  isPlaying,
  currentText,
  speed,
  speedOptions,
  onPlayPause,
  onStop,
  onSpeedChange,
  onClose,
}: AudioControlsProps) {
  const { t, direction } = useLanguage()

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          dir={direction}
          initial={{ opacity: 0, y: 8, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.94 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          className="absolute bottom-20 left-1/2 z-50 -translate-x-1/2"
          onClick={(e) => e.stopPropagation()}
          onMouseUp={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-xl">
            {/* Current text indicator */}
            {currentText && (
              <p className="max-w-[180px] truncate text-xs text-white/60">
                {currentText.length > 40 ? currentText.slice(0, 40) + "..." : currentText}
              </p>
            )}

            {/* Play / Pause */}
            <button
              type="button"
              onClick={onPlayPause}
              aria-label={isPlaying ? t("reader.pause") : t("reader.play")}
              className="flex size-9 items-center justify-center rounded-full bg-white/15 transition-colors hover:bg-white/25"
            >
              {isPlaying ? (
                <Pause className="size-4" fill="currentColor" />
              ) : (
                <Play className="size-4 ml-0.5" fill="currentColor" />
              )}
            </button>

            {/* Stop */}
            <button
              type="button"
              onClick={onStop}
              aria-label={t("reader.stop")}
              className="flex size-9 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
            >
              <Square className="size-3.5" fill="currentColor" />
            </button>

            {/* Speed selector */}
            <div className="flex items-center gap-1">
              {speedOptions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSpeedChange(s)}
                  className={`rounded-md px-2 py-1 text-[10px] font-semibold transition-colors ${
                    speed === s
                      ? "bg-white text-slate-900"
                      : "text-white/50 hover:text-white/80"
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            {/* Close */}
            <button
              type="button"
              onClick={onClose}
              aria-label={t("common.close") ?? "Close"}
              className="ml-1 rounded-md p-1 transition-colors hover:bg-white/10"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
