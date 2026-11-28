"use client"

import { motion } from "framer-motion"
import { forwardRef } from "react"
import type { ReactNode } from "react"

type RevealProps = {
  children: ReactNode
  className?: string
  delay?: number
}

export const Reveal = forwardRef<HTMLDivElement, RevealProps>(
  function Reveal({ children, className, delay = 0 }, ref) {
    return (
      <motion.section
        ref={ref}
        className={className}
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay }}
      >
        {children}
      </motion.section>
    )
  },
)
