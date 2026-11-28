/**
 * Shared Web Speech API helpers. Both the TTS-only `useAudioPronunciation`
 * hook and the network-audio-first `useAudioPlayback` hook fall back to the
 * browser's speech synthesizer, and both must pick the same "best" voice for a
 * language (preferring a local service voice, then any matching voice).
 */

export function getSpeechSynthesis(): SpeechSynthesis | null {
  if (typeof window === 'undefined') return null
  return window.speechSynthesis ?? null
}

export function findVoice(synth: SpeechSynthesis, langCode: string): SpeechSynthesisVoice | null {
  const voices = synth.getVoices()
  if (!voices.length) return null
  const lang = langCode.toLowerCase()
  return (
    voices.find((v) => v.lang.toLowerCase().startsWith(lang) && v.localService) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(lang)) ??
    null
  )
}