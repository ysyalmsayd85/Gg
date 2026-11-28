'use client'

import { useRef } from 'react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'

export interface OtpInputProps {
  length?: number
  value: string
  onChange: (value: string) => void
  error?: boolean
  disabled?: boolean
}

export function OtpInput({
  length = 6,
  value,
  onChange,
  error = false,
  disabled = false,
}: OtpInputProps) {
  const { t } = useLanguage()
  const inputs = useRef<Array<HTMLInputElement | null>>([])

  const setDigit = (index: number, digit: string) => {
    // The value is a plain string, so it cannot hold a hole between two
    // digits. Splicing a sparse array shifted every later digit one box to the
    // left (clearing cell 2 of "123" used to leave "13" in cells 1-2), so a
    // cleared cell truncates the tail instead and never moves a digit.
    if (digit === '') {
      onChange(value.slice(0, index))
      return
    }
    if (index < value.length) {
      onChange(value.slice(0, index) + digit + value.slice(index + 1))
      return
    }
    onChange((value.slice(0, index) + digit).slice(0, length))
  }

  const handleChange = (index: number, raw: string) => {
    const digit = raw.replace(/\D/g, '').slice(-1)
    if (!digit) return
    // A digit typed into a cell past the end would be dropped by the
    // truncation above, so clamp the write to the first empty cell: existing
    // digits keep their box and the code stays in order.
    const target = index > value.length ? value.length : index
    setDigit(target, digit)
    if (target < length - 1) inputs.current[target + 1]?.focus()
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault()
      if (value[index]) {
        setDigit(index, '')
      } else if (index > 0) {
        inputs.current[index - 1]?.focus()
        setDigit(index - 1, '')
      }
    }
    // arrows are visually reversed in RTL: right key -> previous field
    if (e.key === 'ArrowRight' && index > 0) inputs.current[index - 1]?.focus()
    if (e.key === 'ArrowLeft' && index < length - 1) inputs.current[index + 1]?.focus()
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (pasted) {
      onChange(pasted)
      inputs.current[Math.min(pasted.length, length - 1)]?.focus()
    }
  }

  return (
    // force LTR so digit boxes fill left-to-right like the numbers themselves
    <div className="flex justify-center gap-2.5" dir="ltr">
      {Array.from({ length }).map((_, i) => (
        <input
          key={i}
          ref={(el) => {
            inputs.current[i] = el
          }}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={1}
          disabled={disabled}
          value={value[i] ?? ''}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          aria-label={t('auth.otp_digit', { number: i + 1 })}
          className={cn(
            'size-12 rounded-xl border bg-card text-center text-lg font-bold text-foreground shadow-sm transition-colors outline-none focus-visible:ring-4 disabled:opacity-50 sm:size-14',
            error
              ? 'border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20'
              : 'border-input focus-visible:border-primary focus-visible:ring-primary/20',
          )}
        />
      ))}
    </div>
  )
}
