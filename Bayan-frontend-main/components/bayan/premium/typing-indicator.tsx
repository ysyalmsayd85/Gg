"use client"

import { motion } from "framer-motion"
import { useLanguage } from "@/lib/hooks/use-language"

export function PremiumTypingIndicator() {
  const { t } = useLanguage()
  return (
    <div className="flex items-end gap-3 px-4 py-2" role="status" aria-live="polite">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-indigo-500 text-[10px] font-bold text-white shadow-sm">
        <span className="text-[10px]">AI</span>
      </div>
      <div className="rounded-[22px] border border-border bg-card px-5 py-3 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="inline-block size-2 rounded-full bg-primary"
                animate={{ y: [0, -6, 0] }}
                transition={{
                  duration: 0.6,
                  repeat: Number.POSITIVE_INFINITY,
                  delay: i * 0.15,
                  ease: "easeInOut",
                }}
              />
            ))}
          </div>
          <motion.span
            className="text-sm text-muted-foreground"
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 2, repeat: Number.POSITIVE_INFINITY }}
          >
            {t('bayan.thinking')}
          </motion.span>
        </div>
      </div>
    </div>
  )
}
