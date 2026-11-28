"use client"

import { Check, Sun } from "lucide-react"
import { useLanguage } from '@/lib/hooks/use-language'
import { useTranslationTarget, type TranslationTarget } from '@/lib/hooks/use-translation-target'
import { SUPPORTED_LANGUAGES } from '@/lib/stores/language-store'
import type { ReaderTheme, ThemePreset } from "@/lib/types/reader"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"

interface ReaderSettingsProps {
  open: boolean
  theme: ReaderTheme
  presets: ThemePreset[]
  fontSize: number
  brightness: number
  onClose?: () => void
  onThemeChange?: (theme: ReaderTheme) => void
  onFontSizeChange?: (value: number) => void
  onBrightnessChange?: (value: number) => void
}

export function ReaderSettings({
  open,
  theme,
  presets,
  fontSize,
  brightness,
  onClose,
  onThemeChange,
  onFontSizeChange,
  onBrightnessChange,
}: ReaderSettingsProps) {
  const { t, direction } = useLanguage()
  const { translationTarget, setTranslationTarget } = useTranslationTarget()
  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose?.()}>
      <SheetContent side="bottom" dir={direction} className="max-w-lg p-5 pb-8">
        <SheetHeader className="mb-5">
          <SheetTitle className="text-lg font-bold text-card-foreground">
            {t('reader.settings_title')}
          </SheetTitle>
        </SheetHeader>

        {/* Theme presets */}
        <div className="mb-6">
          <p className="mb-3 text-sm font-semibold text-card-foreground">{t('reader.theme_label')}</p>
          <div className="grid grid-cols-4 gap-3">
            {presets.map((preset) => {
              const active = preset.id === theme
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onThemeChange?.(preset.id)}
                  aria-pressed={active}
                  className={`relative flex flex-col items-center gap-2 rounded-2xl border-2 p-2 transition-colors ${
                    active ? "border-primary" : "border-border hover:border-muted-foreground/40"
                  }`}
                >
                  <span
                    className="flex size-11 items-center justify-center rounded-xl text-sm font-bold shadow-inner"
                    style={{ background: preset.swatchBg, color: preset.swatchFg }}
                  >
                    أ
                  </span>
                  <span className="text-xs font-medium text-card-foreground">{t(preset.label)}</span>
                  {active && (
                    <span className="absolute -top-2 -left-2 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="size-3" />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Font size slider */}
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-card-foreground">{t('reader.font_size')}</p>
            <span className="text-xs text-muted-foreground">{fontSize}px</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-muted-foreground">أ</span>
            <ReaderSlider
              min={14}
              max={32}
              value={fontSize}
              ariaLabel={t('reader.font_size')}
              onChange={(v) => onFontSizeChange?.(v)}
            />
            <span className="text-2xl font-bold text-muted-foreground leading-none">أ</span>
          </div>
        </div>

        {/* Brightness slider */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-card-foreground">{t('reader.brightness_label')}</p>
            <span className="text-xs text-muted-foreground">{t('reader.brightness_value', { value: brightness })}</span>
          </div>
          <div className="flex items-center gap-3">
            <Sun className="size-4 text-muted-foreground" />
            <ReaderSlider
              min={20}
              max={100}
              value={brightness}
              ariaLabel={t('reader.brightness_label')}
              onChange={(v) => onBrightnessChange?.(v)}
            />
            <Sun className="size-6 text-muted-foreground" />
          </div>
        </div>

        {/* Translation target language (FP-3.3) */}
        <div className="mt-6">
          <p className="mb-2 text-sm font-semibold text-card-foreground">{t('reader.translation_target')}</p>
          <div className="flex items-center gap-3">
            <select
              dir={direction}
              value={translationTarget}
              onChange={(e) => setTranslationTarget(e.target.value as TranslationTarget)}
              aria-label={t('reader.translation_target')}
              className="w-full rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm text-card-foreground outline-none focus:border-primary"
            >
              <option value="auto">{t('reader.translation_target_auto')}</option>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>{lang.label}</option>
              ))}
            </select>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">{t('reader.translation_target_hint')}</p>
        </div>
      </SheetContent>
    </Sheet>
  )
}

interface ReaderSliderProps {
  min: number
  max: number
  value: number
  ariaLabel: string
  onChange: (value: number) => void
}

// RTL-aware styled range input. Track fills from the right (start of RTL).
function ReaderSlider({ min, max, value, ariaLabel, onChange }: ReaderSliderProps) {
  const { direction } = useLanguage()
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div className="relative flex-1">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${pct}%`, marginInlineStart: "auto" }}
        />
      </div>
      <input
        type="range"
        dir={direction}
        min={min}
        max={max}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(Number(e.target.value))}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
      <div
        className="pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 translate-x-1/2 rounded-full border-2 border-primary bg-card shadow"
        style={{ insetInlineEnd: `calc(${pct}% - 8px)` }}
      />
    </div>
  )
}
