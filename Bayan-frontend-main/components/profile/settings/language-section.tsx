'use client'

import { ChevronDown } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/lib/stores/language-store'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@/components/ui/dropdown-menu'
import { Globe } from 'lucide-react'
import { SettingsSection, Row } from './shared'

export function LanguageSection() {
  const { language: currentLang, changeLanguage, t } = useLanguage()

  const currentLangLabel =
    SUPPORTED_LANGUAGES.find((l) => l.code === currentLang)?.label || currentLang

  return (
    <SettingsSection icon={Globe} title={t('settings.language')}>
      <Row
        title={t('settings.app_language')}
        description={t('settings.app_language_hint')}
        control={
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-1.5 rounded-lg border border-input bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-accent">
              {currentLangLabel}
              <ChevronDown className="size-3.5 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[140px]">
              <DropdownMenuRadioGroup
                value={currentLang}
                onValueChange={(code) => changeLanguage(code as LanguageCode)}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <DropdownMenuRadioItem key={lang.code} value={lang.code}>
                    {lang.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
    </SettingsSection>
  )
}
