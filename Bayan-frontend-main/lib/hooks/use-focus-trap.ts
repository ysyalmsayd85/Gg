'use client'

import { useCallback, useEffect, useRef } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

function isHidden(el: HTMLElement): boolean {
  // `offsetParent`/`getClientRects()` are unusable here: both are always empty
  // under jsdom, and the closed sidebar relies on `inert`. Walk the ancestors
  // for the declarative hiding mechanisms instead.
  let node: HTMLElement | null = el
  while (node) {
    if (node.hasAttribute('inert') || node.hasAttribute('hidden')) return true
    if (node.getAttribute('aria-hidden') === 'true') return true
    if (node.style?.visibility === 'hidden' || node.style?.display === 'none') return true
    node = node.parentElement
  }
  return false
}

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !isHidden(el) && !el.hasAttribute('disabled'),
  )
}

/**
 * Traps Tab focus inside a modal surface and restores focus to the previously
 * focused element on close.
 *
 * Phase 6 (D4-chat): the rename modal, confirm dialog, and off-canvas sidebar
 * were all rendered without `role="dialog"`, and Tab walked straight out of them
 * into the page behind — a keyboard user could edit the transcript behind an
 * open modal. This hook contains Tab, moves initial focus to the first
 * control, and optionally closes the surface on Escape.
 *
 * The caller owns `role="dialog"` / `aria-modal`; the hook only handles focus.
 */
export function useFocusTrap<T extends HTMLElement = HTMLDivElement>(
  active: boolean,
  onEscape?: () => void,
) {
  const ref = useRef<T | null>(null)

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<T>) => {
      if (e.key === 'Escape') {
        onEscape?.()
        return
      }
      if (e.key !== 'Tab') return
      const node = ref.current
      if (!node) return
      const focusables = getFocusable(node)
      if (focusables.length === 0) {
        e.preventDefault()
        node.focus()
        return
      }
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active_ = document.activeElement
      if (e.shiftKey && (active_ === first || active_ === node)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active_ === last) {
        e.preventDefault()
        first.focus()
      }
    },
    [onEscape],
  )

  useEffect(() => {
    if (!active) return
    const node = ref.current
    if (!node) return
    const previouslyFocused = document.activeElement as HTMLElement | null

    // Move focus into the surface, preferring the first control and falling
    // back to the container itself.
    //
    // This cannot be a single synchronous (or even single-rAF) focus: a surface
    // that animates in — the off-canvas drawer slides on a spring — is still
    // `visibility: hidden` for the first frames after its state flips, and
    // focusing a hidden element is a silent no-op. That left focus on the
    // trigger button behind the drawer, so the drawer opened without focus ever
    // entering it. Retry per frame until focus lands or the surface settles.
    let raf = 0
    let attempts = 0
    const MAX_ATTEMPTS = 20

    const moveFocus = () => {
      if (node.contains(document.activeElement)) return
      const focusables = getFocusable(node)
      ;(focusables[0] ?? node).focus()
      if (node.contains(document.activeElement)) return
      attempts += 1
      if (attempts < MAX_ATTEMPTS) raf = requestAnimationFrame(moveFocus)
    }
    raf = requestAnimationFrame(moveFocus)

    return () => {
      cancelAnimationFrame(raf)
      previouslyFocused?.focus?.()
    }
  }, [active])

  return { ref, handleKeyDown }
}