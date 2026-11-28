import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useAudioPlayback } from '@/lib/hooks/use-audio-playback'

let utterances: Array<{ text: string }> = []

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
  lang = ''
  voice: MockVoice | null = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(text: string) {
    this.text = text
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
    addEventListener: (t: string, cb: () => void) => synth._listeners.set(t, cb),
    removeEventListener: (t: string) => synth._listeners.delete(t),
    get speaking() { return synth._speaking },
    get paused() { return synth._paused },
  }
  return synth
}

let synth: ReturnType<typeof createSynth>

let audioPlayImpl: () => Promise<void> = () => Promise.resolve()
class FakeAudio {
  static instances: FakeAudio[] = []
  url: string
  play: () => Promise<void>
  onplay: (() => void) | null = null
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  pause = vi.fn()
  constructor(url: string) {
    this.url = url
    this.play = audioPlayImpl
    FakeAudio.instances.push(this)
  }
}

describe('useAudioPlayback (FP-5)', () => {
  beforeEach(() => {
    utterances = []
    FakeAudio.instances = []
    audioPlayImpl = () => Promise.resolve()
    synth = createSynth()
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance)
    vi.stubGlobal('Audio', FakeAudio)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    // @ts-expect-error - test-only cleanup
    delete window.speechSynthesis
  })

  it('plays the network audio URL and tracks playback state', () => {
    const { result } = renderHook(() => useAudioPlayback())
    act(() => {
      result.current.play({ url: 'https://cdn/a.mp3', text: 'hello' })
    })
    expect(FakeAudio.instances[0].url).toBe('https://cdn/a.mp3')
    act(() => FakeAudio.instances[0].onplay?.())
    expect(result.current.isPlaying).toBe(true)
    expect(result.current.currentUrl).toBe('https://cdn/a.mp3')
    act(() => FakeAudio.instances[0].onended?.())
    expect(result.current.isPlaying).toBe(false)
    expect(result.current.currentUrl).toBeNull()
  })

  it('does not touch speech synthesis while network audio plays', () => {
    const { result } = renderHook(() => useAudioPlayback())
    act(() => {
      result.current.play({ url: 'https://cdn/a.mp3', text: 'hello' })
    })
    expect(synth.speak).not.toHaveBeenCalled()
  })

  it('falls back to browser TTS when the audio element errors', () => {
    const { result } = renderHook(() => useAudioPlayback())
    act(() => {
      result.current.play({ url: 'https://cdn/a.mp3', text: 'hello', language: 'ar' })
    })
    act(() => FakeAudio.instances[0].onerror?.())
    expect(synth.speak).toHaveBeenCalledTimes(1)
    expect(utterances[0].text).toBe('hello')
    expect(utterances[0].lang).toBe('ar')
  })

  it('falls back to browser TTS when play() rejects (NotAllowedError)', async () => {
    audioPlayImpl = () => Promise.reject(new Error('NotAllowedError'))
    const { result } = renderHook(() => useAudioPlayback())
    act(() => {
      result.current.play({ url: 'https://cdn/a.mp3', text: 'hello' })
    })
    await act(async () => {})
    expect(synth.speak).toHaveBeenCalledTimes(1)
  })

  it('speaks via TTS when no URL is provided and picks the best voice', () => {
    synth._voices = [new MockVoice('en-US'), new MockVoice('ar-SA')]
    const { result } = renderHook(() => useAudioPlayback())
    act(() => {
      result.current.play({ text: 'مرحبا', language: 'ar' })
    })
    expect(synth.speak).toHaveBeenCalledTimes(1)
    expect(utterances[0].voice).toBe(synth._voices[1])
  })

  it('toggles pause/resume when re-tapping the same TTS text', () => {
    const { result } = renderHook(() => useAudioPlayback())
    act(() => { result.current.play({ text: 'hello' }) })
    act(() => { result.current.play({ text: 'hello' }) })
    expect(synth.pause).toHaveBeenCalledTimes(1)
    expect(result.current.isPlaying).toBe(false)
    act(() => { result.current.play({ text: 'hello' }) })
    expect(synth.resume).toHaveBeenCalledTimes(1)
    expect(result.current.isPlaying).toBe(true)
  })

  it('stop cancels both the audio element and a pending utterance', () => {
    const { result } = renderHook(() => useAudioPlayback())
    act(() => {
      result.current.play({ url: 'https://cdn/a.mp3', text: 'hello' })
    })
    act(() => FakeAudio.instances[0].onplay?.())
    act(() => result.current.stop())
    expect(FakeAudio.instances[0].pause).toHaveBeenCalled()
    expect(synth.cancel).toHaveBeenCalled()
    expect(result.current.isPlaying).toBe(false)
  })

  it('cancels playback on unmount', () => {
    const { result, unmount } = renderHook(() => useAudioPlayback())
    act(() => {
      result.current.play({ text: 'hello' })
    })
    act(() => unmount())
    expect(synth.cancel).toHaveBeenCalled()
  })
})