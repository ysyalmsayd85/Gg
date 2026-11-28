'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, Globe } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface LanguageOption {
  code: string
  label: string
}

export interface LanguagePickerProps {
  languages: LanguageOption[]
  value: string
  onChange: (code: string) => void
}

export function LanguagePicker({ languages, value, onChange }: LanguagePickerProps) {
  const [open, setOpen] = useState(false)
  const current = languages.find((l) => l.code === value) ?? languages[0]

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-xl border border-border bg-card/60 px-3.5 py-2 text-sm font-medium text-foreground shadow-sm backdrop-blur-md transition-colors hover:bg-muted"
      >
        <Globe className="size-4 text-muted-foreground" aria-hidden="true" />
        <span>{current?.label}</span>
        <ChevronDown
          className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-hidden="true" />
            <motion.ul
              role="listbox"
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="absolute start-0 z-20 mt-2 w-44 overflow-hidden rounded-xl border border-glass-border bg-glass p-1.5 shadow-xl shadow-black/10 backdrop-blur-xl"
            >
              {languages.map((lang) => (
                <li key={lang.code}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={lang.code === value}
                    onClick={() => {
                      onChange(lang.code)
                      setOpen(false)
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                  >
                    <span>{lang.label}</span>
                    {lang.code === value && (
                      <Check className="size-4 text-primary" aria-hidden="true" />
                    )}
                  </button>
                </li>
              ))}
            </motion.ul>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
