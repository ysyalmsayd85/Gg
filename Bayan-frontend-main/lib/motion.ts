import type { Variants, Transition } from 'framer-motion'

/** Native-feeling spring used for modals, drawers and shared elements. */
export const spring: Transition = {
  type: 'spring',
  stiffness: 320,
  damping: 30,
  mass: 0.9,
}

export const softSpring: Transition = {
  type: 'spring',
  stiffness: 260,
  damping: 26,
}

/** Container that staggers its children into view. */
export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
}

/** Individual list item entrance. */
export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 16, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: softSpring,
  },
}

/** Fade + lift used for section transitions. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
}

/** Page-level enter/exit transition for route changes. */
export const pageTransition: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 260, damping: 25 } },
  exit: { opacity: 0, y: -4, transition: { duration: 0.15 } },
}

/** Hover + tap scale for cards and touch targets. */
export const cardHover = {
  whileHover: { scale: 1.02 },
  whileTap: { scale: 0.97 },
  transition: { type: 'spring', stiffness: 300, damping: 24 } satisfies Transition,
}
