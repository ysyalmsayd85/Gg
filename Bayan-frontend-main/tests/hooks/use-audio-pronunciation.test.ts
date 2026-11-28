import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useAudioPronunciation } from '@/lib/hooks/use-audio-pronunciation'

let utterances: MockUtterance[] = []

class MockVoice {
  lang: string
  localService: boolean
  constructor(lang: string, localService = true) {
    this.lang = lang
    this.localService = localService
  }
}

class MockUtterance {
  text: string
  lang: string
  rate = 1
  voice: MockVoice | null = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(text: string) {
    this.text = text
    this.lang = ''
    utterances.push(this)
  }
}

function createSynth() {
  const synth = {
    _voices: [] as MockVoice[],
    _speaking: false,
    _paused: false,
    _listeners: new Map<string, () => void>(),
    get voices() { return synth._voices },
    getVoices: () => synth._voices,
    speak: vi.fn(() => { synth._speaking = true; synth._paused = false }),
    cancel: vi.fn(() => { synth._speaking = false; synth._paused = false }),
    pause: vi.fn(() => { synth._paused = true }),
    resume: vi.fn(() => { synth._paused = false; synth._speaking = true }),
    addEventListener: (type: string, cb: () => void) => synth._listeners.set(type, cb),
    removeEventListener: (type: string) => synth._listeners.delete(type),
    get speaking() { return synth._speaking },
    get paused() { return synth._paused },
    setSpeaking: (v: boolean) => { synth._speaking = v },
    fireVoicesChanged: () => synth._listeners.get('voiceschanged')?.(),
  }
  return synth
}

let synth: ReturnType<typeof createSynth>

describe('useAudioPronunciation', () => {
  beforeEach(() => {
    utterances = []
    synth = createSynth()
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    // @ts-expect-error - cleanup of test-only property
    delete window.speechSynthesis
  })

  it('no-ops when speechSynthesis is unavailable', () => {
    // @ts-expect-error - simulating absence
    delete window.speechSynthesis
    const { result } = renderHook(() => useAudioPronunciation())
    act(() => result.current.playPronunciation('hello'))
    expect(result.current.isPlaying).toBe(false)
  })

  it('speaks text and marks it as playing', () => {
    const { result } = renderHook(() => useAudioPronunciation())
    act(() => result.current.playPronunciation('مرحبا', 'ar'))
    expect(synth.speak).toHaveBeenCalledTimes(1)
    expect(synth.speaking).toBe(true)
    expect(result.current.isPlaying).toBe(true)
    expect(result.current.currentText).toBe('مرحبا')
    expect(utterances[0].lang).toBe('ar')
  })

  it('attaches the best matching voice', () => {
    synth._voices = [new MockVoice('en-US'), new MockVoice('ar-SA')]
    const { result } = renderHook(() => useAudioPronunciation())
    act(() => result.current.playPronunciation('مرحبا', 'ar'))
    expect(utterances[0].voice).toBe(synth._voices[1])
  })

  it('falls back to a non-local voice when no local one matches', () => {
    synth._voices = [new MockVoice('ar-EG', false)]
    const { result } = renderHook(() => useAudioPronunciation())
    act(() => result.current.playPronunciation('مرحبا', 'ar'))
    expect(utterances[0].voice).toBe(synth._voices[0])
  })

  it('registers and fires the voiceschanged listener', () => {
    const { result } = renderHook(() => useAudioPronunciation())
    expect(synth._listeners.has('voiceschanged')).toBe(true)
    act(() => synth.fireVoicesChanged())
    expect(result.current.isPlaying).toBe(false)
  })

  it('pauses the same text when already speaking and resumes on the next tap', () => {
    const { result } = renderHook(() => useAudioPronunciation())
    act(() => result.current.playPronunciation('hello', 'en'))
    act(() => result.current.playPronunciation('hello', 'en'))
    expect(synth.pause).toHaveBeenCalledTimes(1)
    expect(result.current.isPlaying).toBe(false)

    act(() => result.current.playPronunciation('hello', 'en'))
    expect(synth.resume).toHaveBeenCalledTimes(1)
    expect(result.current.isPlaying).toBe(true)
  })

  it('cancels and switches text when a different word is requested', () => {
    const { result } = renderHook(() => useAudioPronunciation())
    act(() => result.current.playPronunciation('hello', 'en'))
    act(() => result.current.playPronunciation('مرحبا', 'ar'))
    expect(synth.cancel).toHaveBeenCalled()
    expect(utterances[utterances.length - 1].text).toBe('مرحبا')
  })

  it('resets state when the utterance ends', () => {
    const { result } = renderHook(() => useAudioPronunciation())
    act(() => result.current.playPronunciation('hello', 'en'))
    act(() => utterances[0].onend?.())
    expect(result.current.isPlaying).toBe(false)
    expect(result.current.currentText).toBe('')
  })

  it('resets state on utterance error', () => {
    const { result } = renderHook(() => useAudioPronunciation())
    act(() => result.current.playPronunciation('hello', 'en'))
    act(() => utterances[0].onerror?.())
    expect(result.current.isPlaying).toBe(false)
  })

  it('setSpeed restarts playback at the new rate while speaking', () => {
    const { result } = renderHook(() => useAudioPronunciation())
    act(() => result.current.playPronunciation('hello', 'en'))
    act(() => result.current.setSpeed(2))
    expect(synth.cancel).toHaveBeenCalled()
    expect(utterances[utterances.length - 1].rate).toBe(2)
    expect(result.current.speed).toBe(2)
    expect(result.current.isPlaying).toBe(true)
  })

  it('setSpeed just updates the speed when nothing is playing', () => {
    const { result } = renderHook(() => useAudioPronunciation())
    act(() => result.current.setSpeed(0.5))
    expect(result.current.speed).toBe(0.5)
    expect(result.current.speedOptions).toEqual([0.5, 1, 1.5, 2])
  })

  it('stop cancels playback and resets state', () => {
    const { result } = renderHook(() => useAudioPronunciation())
    act(() => result.current.playPronunciation('hello', 'en'))
    act(() => result.current.stop())
    expect(synth.cancel).toHaveBeenCalled()
    expect(result.current.isPlaying).toBe(false)
    expect(result.current.currentText).toBe('')
  })

  it('cancels playback on unmount', () => {
    const { unmount } = renderHook(() => useAudioPronunciation())
    act(() => unmount())
    expect(synth.cancel).toHaveBeenCalled()
  })
})