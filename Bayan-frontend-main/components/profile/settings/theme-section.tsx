'use client'

import { useTheme } from 'next-themes'
import { Palette, Sun, Moon, Laptop, type LucideIcon } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { ThemeToggle } from '@/components/theme-toggle'
import { SettingsSection, Row } from './shared'

type ThemeMode = 'light' | 'dark' | 'system'

export function ThemeSection() {
  const { theme: currentTheme, setTheme } = useTheme()
  const theme = (currentTheme ?? 'system') as ThemeMode
  const { t } = useLanguage()

  const themeOptions: { value: ThemeMode; label: string; icon: LucideIcon }[] = [
    { value: 'light', label: t('settings.light'), icon: Sun },
    { value: 'dark', label: t('settings.dark'), icon: Moon },
    { value: 'system', label: t('settings.system'), icon: Laptop },
  ]

  return (
    <SettingsSection icon={Palette} title={t('settings.theme')}>
      <Row
        title={t('settings.theme')}
        description={t('settings.theme_hint')}
        control={
          <div role="radiogroup" aria-label={t('settings.theme')} className="flex items-center gap-1 overflow-hidden rounded-xl bg-muted p-1">
            {themeOptions.map((opt) => {
              const Icon = opt.icon
              const active = theme === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setTheme(opt.value)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-card text-primary shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className="size-3.5" />
                  {opt.label}
                </button>
              )
            })}
          </div>
        }
      />
      <Row
        title={t('settings.quick_toggle')}
        description={t('settings.theme_hint')}
        control={<ThemeToggle />}
      />
    </SettingsSection>
  )
}
