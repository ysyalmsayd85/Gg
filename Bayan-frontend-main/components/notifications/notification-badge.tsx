'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useLanguage } from '@/lib/hooks/use-language'

interface NotificationBadgeProps {
  count: number
  /** max number before showing "+" (e.g. 99+) */
  max?: number
  className?: string
}

/**
 * A small animated red badge for navigation icons (e.g. a bell).
 * - Mounts with a spring "pop".
 * - Bounces/pulses whenever the count INCREASES.
 * Place inside a `relative` container.
 */
export function NotificationBadge({
  count,
  max = 99,
  className = '',
}: NotificationBadgeProps) {
  const { t } = useLanguage()
  const prev = useRef(count)
  const [pulseKey, setPulseKey] = useState(0)

  useEffect(() => {
    if (count > prev.current) {
      // trigger a fresh bounce/pulse animation
      setPulseKey((k) => k + 1)
    }
    prev.current = count
  }, [count])

  if (count <= 0) return null

  const display = count > max ? `${max}+` : String(count)

  return (
    <AnimatePresence>
      <motion.span
        key="badge"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 600, damping: 18 }}
        className={`pointer-events-none absolute -top-1.5 -left-1.5 z-10 flex min-w-[1.15rem] items-center justify-center rounded-full bg-destructive px-1 text-[0.65rem] font-bold leading-none text-white shadow-md ring-2 ring-background ${className}`}
        style={{ height: '1.15rem' }}
        aria-label={t('notifications.unread_count', { display })}
      >
        {/* pulse ring that fires on increase */}
        <motion.span
          key={pulseKey}
          initial={{ scale: 1, opacity: 0.6 }}
          animate={{ scale: 2.2, opacity: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="absolute inset-0 rounded-full bg-destructive"
        />
        {/* bounce the number itself on increase */}
        <motion.span
          key={`num-${pulseKey}`}
          initial={pulseKey === 0 ? false : { scale: 1.6 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 12 }}
          dir="ltr"
          className="relative"
        >
          {display}
        </motion.span>
      </motion.span>
    </AnimatePresence>
  )
}
