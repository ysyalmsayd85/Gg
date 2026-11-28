'use client'

import { useState, useEffect, useCallback } from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isIOSWebViewFreeSafari(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  if (
    'standalone' in window.navigator &&
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  ) {
    return false
  }
  const ua = window.navigator.userAgent || ''
  // Never treat Chrome/Firefox/Opera/Edge on iOS as "Safari can't prompt"
  const nonSafari = /CriOS|FxiOS|OPiOS|EdgiOS/i.test(ua)
  if (nonSafari) return false
  const onIPhone = /iP(hone|ad|od)/i.test(ua)
  // iPadOS 13+ identifies as a Mac — require Safari + touch to catch the
  // real iPad rather than a desktop Mac.
  const macWithTouch =
    /Macintosh/i.test(ua) && /Safari/i.test(ua) && 'ontouchend' in document
  return onIPhone || macWithTouch
}

export function useInstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [isInstalled, setIsInstalled] = useState(false)
  // iOS Safari has no beforeinstallprompt — the only path is manual "Add to
  // Home Screen" guidance (5.7).
  const [isIOS] = useState(isIOSWebViewFreeSafari)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
    }

    const onInstalled = () => {
      setIsInstalled(true)
      setDeferred(null)
    }

    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)

    if ('standalone' in window.navigator && (window.navigator as Navigator & { standalone?: boolean }).standalone) {
      setIsInstalled(true)
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const install = useCallback(async () => {
    if (!deferred) return false
    await deferred.prompt()
    const { outcome } = await deferred.userChoice
    setDeferred(null)
    if (outcome === 'accepted') {
      try {
        localStorage.setItem('bayan-install-done', '1')
      } catch {
        // storage unavailable
      }
    }
    return outcome === 'accepted'
  }, [deferred])

  return {
    canInstall: deferred !== null && !isInstalled,
    isInstalled,
    // 5.7: true on iOS Safari when not installed and no native prompt exists;
    // the UI should then show "Tap Share → Add to Home Screen" guidance.
    canInstallIOS: isIOS && !isInstalled,
    install,
  }
}
