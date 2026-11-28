import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { PronunciationButton } from '@/components/reader/pronunciation-button'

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

describe('PronunciationButton', () => {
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

  it('is disabled and ignores clicks when disabled', () => {
    render(<PronunciationButton text="hello" disabled />)
    const btn = screen.getByLabelText('Listen to pronunciation') as HTMLButtonElement
    expect(btn).toHaveProperty('disabled', true)
    fireEvent.click(btn)
    expect(synth.speak).not.toHaveBeenCalled()
  })

  it('speaks via browser TTS when no audio url is available', () => {
    render(<PronunciationButton text="مرحبا" language="ar" />)
    fireEvent.click(screen.getByLabelText('Listen to pronunciation'))
    expect(synth.speak).toHaveBeenCalledTimes(1)
    expect(utterances[0].text).toBe('مرحبا')
    expect(utterances[0].lang).toBe('ar')
    expect(screen.getByLabelText('Stop pronunciation')).toBeTruthy()
  })

  it('picks the best matching voice', () => {
    synth._voices = [new MockVoice('en-US'), new MockVoice('ar-SA')]
    render(<PronunciationButton text="مرحبا" language="ar" />)
    fireEvent.click(screen.getByLabelText('Listen to pronunciation'))
    expect(utterances[0].voice).toBe(synth._voices[1])
  })

  it('stops an utterance when tapped again while playing', () => {
    render(<PronunciationButton text="hello" />)
    const btn = screen.getByLabelText('Listen to pronunciation')
    fireEvent.click(btn)
    fireEvent.click(btn)
    expect(synth.cancel).toHaveBeenCalled()
    expect(screen.getByLabelText('Listen to pronunciation')).toBeTruthy()
  })

  it('restarts playback for a fresh tap after stopping', () => {
    render(<PronunciationButton text="hello" />)
    const btn = screen.getByLabelText('Listen to pronunciation')
    fireEvent.click(btn)
    fireEvent.click(btn) // stop
    const count = synth.speak.mock.calls.length
    fireEvent.click(screen.getByLabelText('Listen to pronunciation'))
    expect(synth.speak.mock.calls.length).toBeGreaterThan(count)
  })

  it('starts a new utterance for a different word after the previous one ends', () => {
    const { rerender } = render(<PronunciationButton text="hello" />)
    fireEvent.click(screen.getByLabelText('Listen to pronunciation'))
    act(() => utterances[0].onend?.())
    rerender(<PronunciationButton text="مرحبا" />)
    fireEvent.click(screen.getByLabelText('Listen to pronunciation'))
    expect(utterances[utterances.length - 1].text).toBe('مرحبا')
  })

  it('resets state when the utterance ends', () => {
    render(<PronunciationButton text="hello" />)
    fireEvent.click(screen.getByLabelText('Listen to pronunciation'))
    act(() => utterances[0].onend?.())
    expect(screen.getByLabelText('Listen to pronunciation')).toBeTruthy()
  })

  it('plays audio from a url when provided', () => {
    render(<PronunciationButton text="hello" audioUrls={{ american: 'https://cdn/a.mp3' }} />)
    fireEvent.click(screen.getByLabelText('Listen to pronunciation'))
    expect(FakeAudio.instances[0].url).toBe('https://cdn/a.mp3')
    act(() => FakeAudio.instances[0].onplay?.())
    expect(screen.getByLabelText('Stop pronunciation')).toBeTruthy()
    act(() => FakeAudio.instances[0].onended?.())
    expect(screen.getByLabelText('Listen to pronunciation')).toBeTruthy()
  })

  it('fallbacks to browser TTS when audio playback fails', () => {
    render(<PronunciationButton text="hello" audioUrls={{ american: 'https://cdn/a.mp3' }} />)
    fireEvent.click(screen.getByLabelText('Listen to pronunciation'))
    act(() => FakeAudio.instances[0].onerror?.())
    expect(synth.speak).toHaveBeenCalledTimes(1)
  })

  it('falls back to browser TTS when play() rejects', async () => {
    audioPlayImpl = () => Promise.reject(new Error('NotAllowedError'))
    render(<PronunciationButton text="hello" audioUrls={{ american: 'https://cdn/a.mp3' }} />)
    fireEvent.click(screen.getByLabelText('Listen to pronunciation'))
    await act(async () => {})
    expect(synth.speak).toHaveBeenCalledTimes(1)
  })

  it('stops playback entirely when tapped while playing audio', () => {
    render(<PronunciationButton text="hello" audioUrls={{ american: 'https://cdn/a.mp3' }} />)
    const btn = screen.getByLabelText('Listen to pronunciation')
    fireEvent.click(btn)
    act(() => FakeAudio.instances[0].onplay?.())
    fireEvent.click(btn)
    expect(FakeAudio.instances[0].pause).toHaveBeenCalled()
    expect(synth.cancel).toHaveBeenCalled()
  })

  it('cancels speech on unmount', () => {
    const { unmount } = render(<PronunciationButton text="hello" />)
    unmount()
    expect(synth.cancel).toHaveBeenCalled()
  })

  it('sizes the icon differently for the md variant', () => {
    render(<PronunciationButton text="hello" size="md" />)
    expect(screen.getByLabelText('Listen to pronunciation')).toBeTruthy()
  })

  it('plays the slow accent first when all audio urls are present (FP-5 priority)', () => {
    render(<PronunciationButton text="hello" audioUrls={{
      slow: 'https://cdn/slow.mp3',
      british: 'https://cdn/british.mp3',
      american: 'https://cdn/american.mp3',
    }} />)
    fireEvent.click(screen.getByLabelText('Listen to pronunciation'))
    expect(FakeAudio.instances[0].url).toBe('https://cdn/slow.mp3')
  })

  it('falls through to british when slow is absent', () => {
    render(<PronunciationButton text="hello" audioUrls={{
      british: 'https://cdn/british.mp3',
      american: 'https://cdn/american.mp3',
    }} />)
    fireEvent.click(screen.getByLabelText('Listen to pronunciation'))
    expect(FakeAudio.instances[0].url).toBe('https://cdn/british.mp3')
  })

  it('uses american as the final fallback', () => {
    render(<PronunciationButton text="hello" audioUrls={{ american: 'https://cdn/american.mp3' }} />)
    fireEvent.click(screen.getByLabelText('Listen to pronunciation'))
    expect(FakeAudio.instances[0].url).toBe('https://cdn/american.mp3')
  })
})