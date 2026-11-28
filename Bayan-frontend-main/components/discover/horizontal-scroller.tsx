"use client"

import { motion } from "framer-motion"
import type { ReactNode } from "react"
import { Children } from "react"

type HorizontalScrollerProps = {
  children: ReactNode
  className?: string
}

/**
 * Snap-scrolling horizontal track (RTL-aware) with a staggered
 * entrance for its direct children.
 */
export function HorizontalScroller({ children, className }: HorizontalScrollerProps) {
  return (
    <motion.div
      className={
        "flex gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden snap-x snap-mandatory " +
        (className ?? "")
      }
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-60px" }}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: 0.07 } },
      }}
    >
      {Children.map(children, (child) => (
        <motion.div
          variants={{
            hidden: { opacity: 0, x: 40 },
            show: { opacity: 1, x: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
          }}
        >
          {child}
        </motion.div>
      ))}
    </motion.div>
  )
}
