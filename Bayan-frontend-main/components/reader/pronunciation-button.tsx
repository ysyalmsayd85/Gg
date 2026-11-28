'use client'

import { useCallback } from 'react'
import { Speaker } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAudioPlayback } from '@/lib/hooks/use-audio-playback'

interface PronunciationButtonProps {
  text: string
  language?: string
  audioUrls?: { american?: string; british?: string; slow?: string }
  size?: 'sm' | 'md'
  disabled?: boolean
  className?: string
}

/**
 * FP-5 pronunciation control. Plays the best available audio URL for the word
 * (brightness order: slow → british → american — the slow accent is the safest
 * for learners) through the shared `useAudioPlayback` engine, falling back to
 * browser TTS when no URL exists or playback fails.
 */
export function PronunciationButton({
  text,
  language,
  audioUrls,
  size = 'sm',
  disabled,
  className,
}: PronunciationButtonProps) {
  const { isPlaying, play, stop } = useAudioPlayback()

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      e.preventDefault()
      if (disabled) return

      if (isPlaying) {
        stop()
        return
      }
      const url = audioUrls?.slow ?? audioUrls?.british ?? audioUrls?.american
      play({ url, text, language })
    },
    [disabled, isPlaying, stop, audioUrls, play, text, language],
  )

  const iconSize = size === 'sm' ? 'size-3.5' : 'size-4'

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center rounded-md transition-colors hover:bg-white/10',
        size === 'sm' ? 'p-1.5' : 'p-2',
        isPlaying && 'bg-white/10',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
      aria-label={isPlaying ? 'Stop pronunciation' : 'Listen to pronunciation'}
    >
      <Speaker className={cn(iconSize, isPlaying && 'animate-pulse')} />
    </button>
  )
}