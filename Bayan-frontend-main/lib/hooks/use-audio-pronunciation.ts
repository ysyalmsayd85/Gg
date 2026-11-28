'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getSpeechSynthesis, findVoice } from '@/lib/utils/speech-synthesis'

const SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const
export type AudioSpeed = (typeof SPEED_OPTIONS)[number]

interface AudioPronunciationState {
  isPlaying: boolean
  currentText: string
  speed: AudioSpeed
}

export function useAudioPronunciation() {
  const [state, setState] = useState<AudioPronunciationState>({
    isPlaying: false,
    currentText: '',
    speed: 1,
  })
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(() => {
    const synth = getSpeechSynthesis()
    if (!synth) return
    // Some browsers need a voicesloaded listener to get the voice list
    const handler = () => synth.getVoices()
    synth.addEventListener('voiceschanged', handler)
    return () => synth.removeEventListener('voiceschanged', handler)
  }, [])

  const stop = useCallback(() => {
    const synth = getSpeechSynthesis()
    synth?.cancel()
    utteranceRef.current = null
    setState({ isPlaying: false, currentText: '', speed: 1 })
  }, [])

  const playPronunciation = useCallback(
    (text: string, language?: string) => {
      const synth = getSpeechSynthesis()
      if (!synth) return

      // If already playing the same text, pause/resume toggle
      if (synth.speaking && utteranceRef.current) {
        if (utteranceRef.current.text === text) {
          if (synth.paused) {
            synth.resume()
            setState((s) => ({ ...s, isPlaying: true }))
          } else {
            synth.pause()
            setState((s) => ({ ...s, isPlaying: false }))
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
      utterance.rate = state.speed

      utterance.onend = () => {
        utteranceRef.current = null
        setState((s) => ({ ...s, isPlaying: false, currentText: '' }))
      }
      utterance.onerror = () => {
        utteranceRef.current = null
        setState((s) => ({ ...s, isPlaying: false, currentText: '' }))
      }

      utteranceRef.current = utterance
      synth.speak(utterance)
      setState({ isPlaying: true, currentText: text, speed: state.speed })
    },
    [state.speed],
  )

  const setSpeed = useCallback((speed: AudioSpeed) => {
    setState((s) => ({ ...s, speed }))
    // If currently playing, restart with new speed
    const synth = getSpeechSynthesis()
    if (synth?.speaking && utteranceRef.current) {
      const text = utteranceRef.current.text
      const lang = utteranceRef.current.lang
      synth.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = lang
      utterance.rate = speed
      const voice = findVoice(synth, lang)
      if (voice) utterance.voice = voice
      utterance.onend = () => {
        utteranceRef.current = null
        setState((s) => ({ ...s, isPlaying: false, currentText: '' }))
      }
      utterance.onerror = () => {
        utteranceRef.current = null
        setState((s) => ({ ...s, isPlaying: false, currentText: '' }))
      }
      utteranceRef.current = utterance
      synth.speak(utterance)
      setState((s) => ({ ...s, isPlaying: true }))
    }
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      const synth = getSpeechSynthesis()
      synth?.cancel()
    }
  }, [])

  return {
    isPlaying: state.isPlaying,
    currentText: state.currentText,
    speed: state.speed,
    speedOptions: SPEED_OPTIONS,
    playPronunciation,
    stop,
    setSpeed,
  }
}
