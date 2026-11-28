'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useLanguage } from '@/lib/hooks/use-language'

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const prefersReducedMotion = useReducedMotion()
  const { direction } = useLanguage()

  // Hydration determinism: during SSR the language store falls back to its
  // 'ar' (rtl) default, so the server markup always carries the rtl branch.
  // The client store resolves the visitor's real language synchronously at
  // module load (e.g. navigator.language -> 'en'), which would flip the
  // initial x sign before hydration and break the markup match. Pin the
  // pre-mount render to the SSR branch, then adopt the real direction once
  // mounted. `initial` is only read on mount, so adopting the real direction
  // never restarts the running enter animation.
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  const isRTL = mounted ? direction === 'rtl' : true

  if (prefersReducedMotion) {
    return <>{children}</>
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pathname}
        initial={{ opacity: 0, x: isRTL ? -20 : 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: isRTL ? 20 : -20 }}
        transition={{
          type: 'spring',
          stiffness: 260,
          damping: 25,
          mass: 0.9,
        }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  )
}
