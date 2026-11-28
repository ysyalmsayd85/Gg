'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUp } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'

// T3.3/3.3.1: replaced framer-motion useScroll/useSpring with a single passive
// scroll listener driving the ring progress directly. Cheaper on low-end
// devices (no per-frame spring animation) and respects reduced motion.
export function ScrollToTop() {
  const { t } = useLanguage()
  const [visible, setVisible] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const ringRef = useRef<SVGCircleElement>(null)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const onMq = () => setReducedMotion(mq.matches)
    mq.addEventListener('change', onMq)

    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const progress = Math.min(1, Math.max(0, window.scrollY / max))
      if (ringRef.current) {
        // r=46 -> circumference = 2 * PI * 46 ≈ 289.03
        const circ = 2 * Math.PI * 46
        ringRef.current.style.strokeDashoffset = String(circ * (1 - progress))
      }
      setVisible(window.scrollY > 600)
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      mq.removeEventListener('change', onMq)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })
  }

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label={t('aria.scroll_to_top')}
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={`fixed bottom-6 end-6 z-50 grid size-12 place-items-center rounded-full bg-card text-foreground shadow-lg ring-1 ring-border/60 transition-[opacity,transform,box-shadow] duration-200 hover:shadow-xl active:scale-95 ${
        visible ? 'translate-y-0 scale-100 opacity-100' : 'pointer-events-none translate-y-1 scale-90 opacity-0'
      }`}
    >
      <svg className="pointer-events-none absolute inset-0 size-full -rotate-90" viewBox="0 0 100 100">
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke="var(--border)"
          strokeWidth="4"
        />
        <circle
          ref={ringRef}
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke="var(--primary)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="289.03"
          strokeDashoffset="289.03"
        />
      </svg>
      <ArrowUp className="relative size-5" />
    </button>
  )
}
