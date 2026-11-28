"use client"

import { motion } from "framer-motion"
import { RefreshCw, ArrowRight, Shrink, Expand, Sparkles } from "lucide-react"
import { useLanguage } from "@/lib/hooks/use-language"

interface PremiumQuickActionsProps {
  onRegenerate?: () => void
  onContinue?: () => void
  onImprove?: () => void
  onShorter?: () => void
  onLonger?: () => void
  isVisible?: boolean
}

export function PremiumQuickActions({
  onRegenerate,
  onContinue,
  onImprove,
  onShorter,
  onLonger,
  isVisible = false,
}: PremiumQuickActionsProps) {
  const { t } = useLanguage()
  const actions = [
    { icon: RefreshCw, label: t('bayan.regenerate'), onClick: onRegenerate },
    { icon: ArrowRight, label: t('bayan.continue'), onClick: onContinue },
    { icon: Sparkles, label: t('bayan.improve'), onClick: onImprove },
    { icon: Shrink, label: t('bayan.shorter'), onClick: onShorter },
    { icon: Expand, label: t('bayan.longer'), onClick: onLonger },
  ]

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: isVisible ? 1 : 0, y: isVisible ? 0 : 8 }}
      className="flex items-center gap-1.5 overflow-x-auto px-1 py-2"
    >
      {actions.map((action) => (
        <button
          key={action.label}
          onClick={action.onClick}
          className="flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-sm transition-colors hover:border-primary hover:text-primary"
        >
          <action.icon className="size-3.5" />
          {action.label}
        </button>
      ))}
    </motion.div>
  )
}
