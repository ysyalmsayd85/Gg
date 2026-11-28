'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  BookOpen,
  Search,
  Mail,
  Moon,
  Sun,
  Download,
  Heart,
  SearchX,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardTitle, CardDescription } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { LoadingSpinner } from '@/components/bayan/loading-spinner'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { useLanguage } from '@/lib/hooks/use-language'

function Section({
  title,
  description,
  children,
  index = 0,
}: {
  title: string
  description: string
  children: React.ReactNode
  index?: number
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.5, ease: 'easeOut', delay: index * 0.05 }}
      className="rounded-2xl border border-glass-border bg-glass p-6 shadow-lg shadow-black/5 backdrop-blur-xl md:p-8"
    >
      <div className="mb-6">
        <h2 className="text-xl font-bold text-foreground">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {children}
    </motion.section>
  )
}

export default function ShowcasePage() {
  const { t } = useLanguage()
  const [dark, setDark] = useState(false)

  return (
    <div className={dark ? 'dark' : ''}>
      <main className="min-h-screen bg-background px-4 py-10 md:px-8 md:py-16">
        <div className="mx-auto max-w-5xl">
          {/* Header */}
          <motion.header
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="mb-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-3">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
                <BookOpen className="size-6" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-foreground">{t('common.app_name')}</h1>
                <p className="text-sm text-muted-foreground">{t('design_system.subtitle')}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="md"
              onClick={() => setDark((d) => !d)}
              iconStart={dark ? <Sun /> : <Moon />}
            >
              {dark ? t('settings.switch_to_light') : t('settings.switch_to_dark')}
            </Button>
          </motion.header>

          <div className="flex flex-col gap-6">
            {/* Buttons */}
            <Section
              index={0}
              title={t('design_system.buttons_title')}
              description={t('design_system.buttons_desc')}
            >
              <div className="flex flex-col gap-6">
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary">{t('design_system.browse_books')}</Button>
                  <Button variant="secondary">{t('design_system.add_to_favorites')}</Button>
                  <Button variant="outline">{t('design_system.view_details')}</Button>
                  <Button variant="ghost">{t('common.cancel')}</Button>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary" iconStart={<Download />}>
                    {t('design_system.download')}
                  </Button>
                  <Button variant="secondary" iconStart={<Heart />}>
                    {t('design_system.like')}
                  </Button>
                  <Button variant="primary" loading>
                    {t('design_system.saving')}
                  </Button>
                  <Button variant="primary" disabled>
                    {t('design_system.unavailable')}
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary" size="sm">
                    {t('design_system.size_small')}
                  </Button>
                  <Button variant="primary" size="md">
                    {t('design_system.size_medium')}
                  </Button>
                  <Button variant="primary" size="lg">
                    {t('design_system.size_large')}
                  </Button>
                </div>
              </div>
            </Section>

            {/* Inputs */}
            <Section
              index={1}
              title={t('design_system.inputs_title')}
              description={t('design_system.inputs_desc')}
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Input
                  label={t('design_system.search_label')}
                  placeholder={t('design_system.search_placeholder')}
                  icon={<Search className="size-4" />}
                />
                <Input
                  label={t('auth.email')}
                  placeholder="name@example.com"
                  icon={<Mail className="size-4" />}
                />
                <Input
                  label={t('design_system.username_label')}
                  placeholder={t('design_system.username_placeholder')}
                  defaultValue="ب"
                  error={t('design_system.username_error')}
                />
                <Input label={t('design_system.disabled_label')} placeholder={t('design_system.disabled_placeholder')} disabled />
              </div>
            </Section>

            {/* Cards */}
            <Section
              index={2}
              title={t('design_system.cards_title')}
              description={t('design_system.cards_desc')}
            >
              <div className="grid gap-5 sm:grid-cols-3">
                {[
                  { t: t('design_system.arabic_literature'), d: t('design_system.arabic_literature_desc') },
                  { t: t('design_system.science_knowledge'), d: t('design_system.science_knowledge_desc') },
                  { t: t('design_system.history_civilization'), d: t('design_system.history_civilization_desc') },
                ].map((c) => (
                  <Card key={c.t}>
                    <div className="mb-4 flex size-11 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                      <BookOpen className="size-5" aria-hidden="true" />
                    </div>
                    <CardTitle>{c.t}</CardTitle>
                    <CardDescription>{c.d}</CardDescription>
                  </Card>
                ))}
              </div>
            </Section>

            {/* Skeleton */}
            <Section
              index={3}
              title={t('design_system.skeleton_title')}
              description={t('design_system.skeleton_desc')}
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="flex flex-col gap-3">
                  <Skeleton variant="image" />
                  <Skeleton variant="text" className="w-3/4" />
                  <Skeleton variant="text" className="w-1/2" />
                </div>
                <div className="flex items-center gap-4">
                  <Skeleton variant="circle" />
                  <div className="flex flex-1 flex-col gap-3">
                    <Skeleton variant="text" className="w-2/3" />
                    <Skeleton variant="text" />
                    <Skeleton variant="text" className="w-4/5" />
                  </div>
                </div>
              </div>
            </Section>

            {/* Loading Spinner */}
            <Section
              index={4}
              title={t('design_system.spinner_title')}
              description={t('design_system.spinner_desc')}
            >
              <div className="flex flex-wrap items-center justify-around gap-8 rounded-2xl bg-muted/50 py-8">
                <LoadingSpinner size="sm" label={t('design_system.spinner_small')} />
                <LoadingSpinner size="md" label={t('design_system.spinner_medium')} />
                <LoadingSpinner size="lg" label={t('design_system.spinner_large')} />
              </div>
            </Section>

            {/* Empty & Error States */}
            <Section
              index={5}
              title={t('design_system.states_title')}
              description={t('design_system.states_desc')}
            >
              <div className="grid gap-5 md:grid-cols-2">
                <EmptyState
                  icon={<SearchX className="size-8" />}
                  actionLabel={t('design_system.browse_all_books')}
                  onAction={() => {}}
                />
                <ErrorState onRetry={() => {}} />
              </div>
            </Section>
          </div>

          <footer className="mt-10 text-center text-xs text-muted-foreground">
            {t('design_system.footer')}
          </footer>
        </div>
      </main>
    </div>
  )
}
