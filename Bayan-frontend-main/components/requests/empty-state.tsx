"use client"

import { motion } from "framer-motion"
import { Plus } from "lucide-react"
import Image from "next/image"
import { useLanguage } from "@/lib/hooks/use-language"

type EmptyStateProps = {
  onNewRequest: () => void
}

export function EmptyState({ onNewRequest }: EmptyStateProps) {
  const { t } = useLanguage()
  return (
    <motion.div
      className="glass mx-auto flex max-w-md flex-col items-center rounded-3xl px-6 py-12 text-center"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <Image
        src="/empty-requests.png"
        alt={t('request.empty_state_alt')}
        width={220}
        height={220}
        className="mb-6 h-auto w-48 select-none"
        priority
      />
      <h2 className="text-xl font-bold text-card-foreground glass-text-strong">{t('request.empty_title')}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty glass-text">
        {t('request.empty_state_desc')}
      </p>
      <button
        type="button"
        onClick={onNewRequest}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/25 transition-transform hover:-translate-y-0.5 active:translate-y-0"
      >
        <Plus size={18} strokeWidth={2.5} />
        {t('request.empty_state_cta')}
      </button>
    </motion.div>
  )
}
