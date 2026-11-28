'use client'

import { motion } from 'framer-motion'

const COLORS = [
  'var(--primary)',
  'var(--secondary)',
  'var(--gold)',
  'var(--flame)',
  '#60a5fa',
]

const PIECES = Array.from({ length: 26 }, (_, i) => {
  const angle = (i / 26) * Math.PI * 2
  const distance = 70 + Math.random() * 60
  return {
    id: i,
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
    rotate: Math.random() * 360,
    color: COLORS[i % COLORS.length],
    size: 5 + Math.random() * 6,
    delay: Math.random() * 0.08,
  }
})

/** Radial confetti burst — mount when an achievement unlocks. */
export function ConfettiBurst() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-visible"
    >
      {PIECES.map((p) => (
        <motion.span
          key={p.id}
          initial={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
          animate={{
            opacity: 0,
            x: p.x,
            y: p.y,
            scale: 0.4,
            rotate: p.rotate,
          }}
          transition={{ duration: 0.9, delay: p.delay, ease: 'easeOut' }}
          style={{
            position: 'absolute',
            width: p.size,
            height: p.size,
            borderRadius: p.id % 2 ? '9999px' : '2px',
            backgroundColor: p.color,
          }}
        />
      ))}
    </div>
  )
}
