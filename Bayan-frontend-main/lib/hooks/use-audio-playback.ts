'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getSpeechSynthesis, findVoice } from '@/lib/utils/speech-synthesis'

export interface AudioPlaybackOptions {
  /** CDN/external audio URL. When absent (or failing) TTS is used instead. */
  url?: string
  text: string
  language?: string
}

/**
 * FP-5 audio-playback engine: single owner of the HTMLAudioElement and the
 * fallback TTS utterance for a "play pronunciation" control.
 *
 *  - Network audio uses `new Audio(url)` with `preload="none"` — nothing is
 *    fetched until the user taps (plan's preload-on-tap policy).
 *  - Playback errors and `play()` rejections (e.g. NotAllowedError before any
 *    user gesture) fall back to browser TTS for the same text/language.
 *  - `stop()` cancels both the <audio> element and a pending utterance;
 *    unmount cancels everything without touching React state.
 */
export function useAudioPlayback() {
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentUrl, setCurrentUrl] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)

  const playTts = useCallback((text: string, language?: string) => {
    const synth = getSpeechSynthesis()
    if (!synth) return

    // Re-tapping the same word while speaking toggles pause/resume; a
    // different word cancels the in-flight utterance first.
    if (synth.speaking && utteranceRef.current) {
      if (utteranceRef.current.text === text) {
        if (synth.paused) {
          synth.resume()
          setIsPlaying(true)
        } else {
          synth.pause()
          setIsPlaying(false)
        }
        return
      }
      synth.cancel()
    }

    const utterance = new SpeechSynthesisUtterance(text)
    if (language) {
      utterance.lang = language
      const voice = findVoice(synth, language)
      if (voice) utterance.voice = voice
    }
    utterance.onend = () => {
      utteranceRef.current = null
      setIsPlaying(false)
      setCurrentUrl(null)
    }
    utterance.onerror = () => {
      utteranceRef.current = null
      setIsPlaying(false)
      setCurrentUrl(null)
    }

    utteranceRef.current = utterance
    synth.speak(utterance)
    setIsPlaying(true)
    setCurrentUrl(null)
  }, [])

  const playWithUrl = useCallback(
    (url: string, text: string, language?: string) => {
      const audio = new Audio(url)
      audioRef.current = audio
      setCurrentUrl(url)

      const fallbackToTts = () => {
        audioRef.current = null
        setIsPlaying(false)
        playTts(text, language)
      }

      audio.onplay = () => setIsPlaying(true)
      audio.onended = () => {
        setIsPlaying(false)
        audioRef.current = null
        setCurrentUrl(null)
      }
      audio.onerror = fallbackToTts
      audio.play().catch(() => {
        setIsPlaying(false)
        audioRef.current = null
        fallbackToTts()
      })
    },
    [playTts],
  )

  const play = useCallback(
    ({ url, text, language }: AudioPlaybackOptions) => {
      if (url) playWithUrl(url, text, language)
      else playTts(text, language)
    },
    [playWithUrl, playTts],
  )

  const stop = useCallback(() => {
    audioRef.current?.pause()
    audioRef.current = null
    const synth = getSpeechSynthesis()
    synth?.cancel()
    utteranceRef.current = null
    setIsPlaying(false)
    setCurrentUrl(null)
  }, [])

  // Unmount cleanup without any state updates.
  useEffect(() => {
    return () => {
      audioRef.current?.pause()
      audioRef.current = null
      const synth = getSpeechSynthesis()
      synth?.cancel()
      utteranceRef.current = null
    }
  }, [])

  return { isPlaying, currentUrl, play, stop }
}