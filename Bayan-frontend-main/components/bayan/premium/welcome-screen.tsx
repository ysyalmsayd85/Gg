"use client"

import { motion } from "framer-motion"
import { Sparkles, Lightbulb, Code, PenLine, Languages, ListTodo } from "lucide-react"
import { staggerContainer, staggerItem } from "@/lib/motion"
import { useLanguage } from "@/lib/hooks/use-language"

interface PremiumWelcomeScreenProps {
  onSelectPrompt: (prompt: string) => void
  userName?: string
}

const suggestionCards = [
  { icon: Lightbulb, color: "from-yellow-400 to-amber-500", labelKey: "bayan.card_explain_label", promptKey: "bayan.card_explain_prompt" },
  { icon: PenLine, color: "from-blue-400 to-indigo-500", labelKey: "bayan.card_summarize_label", promptKey: "bayan.card_summarize_prompt" },
  { icon: Code, color: "from-green-400 to-emerald-500", labelKey: "bayan.card_code_label", promptKey: "bayan.card_code_prompt" },
  { icon: Languages, color: "from-purple-400 to-pink-500", labelKey: "bayan.card_translate_label", promptKey: "bayan.card_translate_prompt" },
  { icon: ListTodo, color: "from-orange-400 to-red-500", labelKey: "bayan.card_plan_label", promptKey: "bayan.card_plan_prompt" },
]

const quickPromptKeys = [
  "bayan.quick_write_email",
  "bayan.quick_quantum",
  "bayan.quick_debug",
  "bayan.quick_book_recs",
  "bayan.quick_plan_week",
]

export function PremiumWelcomeScreen({
  onSelectPrompt,
  userName,
}: PremiumWelcomeScreenProps) {
  const { t } = useLanguage()

  return (
    <div className="flex size-full flex-col items-center justify-center px-6 py-12">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="flex flex-col items-center gap-6 text-center"
      >
        <div className="flex size-16 items-center justify-center rounded-3xl bg-gradient-to-br from-primary to-indigo-500 shadow-lg shadow-blue-500/20">
          <Sparkles className="size-8 text-white" />
        </div>

        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {userName ? t('bayan.welcome_back_user', { name: userName }) : t('bayan.welcome_title')}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t('bayan.welcome_tagline')}
          </p>
        </div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className="flex flex-wrap justify-center gap-2"
        >
          {suggestionCards.map((card) => {
            const Icon = card.icon
            return (
              <motion.button
                key={card.labelKey}
                variants={staggerItem}
                whileTap={{ scale: 0.95 }}
                onClick={() => onSelectPrompt(t(card.promptKey))}
                className={`flex items-center gap-2 rounded-2xl bg-gradient-to-r ${card.color} px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:shadow-md`}
              >
                <Icon className="size-4" />
                {t(card.labelKey)}
              </motion.button>
            )
          })}
        </motion.div>

        <div className="mt-4 w-full max-w-md">
          <p className="mb-3 text-xs font-medium text-muted-foreground">
            {t('bayan.suggested_prompts')}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {quickPromptKeys.map((key, i) => {
              const prompt = t(key)
              return (
                <motion.button
                  key={key}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 + i * 0.05 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onSelectPrompt(prompt)}
                  className="rounded-full border border-border bg-card px-4 py-2 text-xs font-medium text-muted-foreground shadow-sm transition-colors hover:border-primary hover:text-primary"
                >
                  {prompt}
                </motion.button>
              )
            })}
          </div>
        </div>
      </motion.div>
    </div>
  )
}
