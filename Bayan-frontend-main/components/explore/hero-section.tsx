'use client'

import { motion } from 'framer-motion'
import { useLanguage } from '@/lib/hooks/use-language'

type HeroSectionProps = {
  userName?: string
}

export function HeroSection({ userName }: HeroSectionProps) {
  const { t } = useLanguage()
  return (
    <section className="relative overflow-hidden rounded-3xl px-6 py-10 text-primary-foreground shadow-lg sm:px-10 sm:py-12">
      {/* Animated gradient background */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 animate-[hero-gradient_8s_ease-in-out_infinite]"
        style={{
          background: 'linear-gradient(135deg, oklch(0.45 0.24 270), oklch(0.55 0.18 260), oklch(0.65 0.16 80), oklch(0.45 0.24 270))',
          backgroundSize: '200% 200%',
        }}
      />
      {/* Dark overlay for text readability */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-black/20" />
      {/* Decorative soft accents */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-16 -start-16 size-56 rounded-full"
        style={{ background: 'radial-gradient(ellipse 200px 200px at 50% 50%, color-mix(in oklch, var(--secondary) 40%, transparent) 0%, transparent 60%)' }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-20 -end-10 size-56 rounded-full"
        style={{ background: 'radial-gradient(ellipse 200px 200px at 50% 50%, color-mix(in oklch, var(--primary-foreground) 18%, transparent) 0%, transparent 60%)' }}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative flex flex-col gap-3"
      >
        <span className="w-fit rounded-full bg-primary-foreground/15 px-3 py-1 text-sm font-medium backdrop-blur-sm">
          {t('explore.digital_library')}
        </span>
        <h1 className="max-w-xl text-balance font-heading text-3xl font-extrabold leading-tight sm:text-4xl">
          {t('explore.greeting', { name: userName ?? t('explore.dear_visitor') })}
        </h1>
        <p className="max-w-lg text-pretty text-primary-foreground/85">
          {t('explore.hero_description')}
        </p>
      </motion.div>
    </section>
  )
}
