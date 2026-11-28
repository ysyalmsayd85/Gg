"use client"

import { useState, useCallback } from "react"
import { Copy, Check, Download, Maximize2, X } from "lucide-react"
import { useLanguage } from "@/lib/hooks/use-language"

interface PremiumCodeBlockProps {
  code: string
  language: string
}

export function PremiumCodeBlock({ code, language }: PremiumCodeBlockProps) {
  const { t } = useLanguage()
  const [copied, setCopied] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* ignore */ }
  }, [code])

  const handleDownload = useCallback(() => {
    const ext = language || "txt"
    const blob = new Blob([code], { type: "text/plain" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `code.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }, [code, language])

  const lines = code.split("\n")

  const codeContent = (
    <div className="overflow-x-auto p-4">
      <pre className="text-[13px] leading-relaxed">
        <code>
          {lines.map((line, i) => (
            <div key={i} className="flex">
              <span className="mr-4 min-w-[24px] text-right text-gray-600 select-none">{i + 1}</span>
              <span className="text-gray-200">{line || " "}</span>
            </div>
          ))}
        </code>
      </pre>
    </div>
  )

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-slate-900">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
          <span className="text-[11px] font-medium text-gray-400">{language || "code"}</span>
          <div className="flex items-center gap-1">
            <button onClick={handleCopy} className="flex size-7 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-white/10 hover:text-white" aria-label={t('aria.copy_code')}>
              {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
            </button>
            <button onClick={handleDownload} className="flex size-7 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-white/10 hover:text-white" aria-label={t('aria.download_code')}>
              <Download className="size-3.5" />
            </button>
            <button onClick={() => setFullscreen(false)} className="flex size-7 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-white/10 hover:text-white" aria-label={t('aria.close_fullscreen')}>
              <X className="size-3.5" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto">{codeContent}</div>
      </div>
    )
  }

  return (
    <div className="my-3 overflow-hidden rounded-2xl border border-border bg-slate-900">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
        <span className="text-[11px] font-medium text-gray-400">{language || "code"}</span>
        <div className="flex items-center gap-1">
          <button
            onClick={handleCopy}
            className="flex size-7 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
            aria-label={t('aria.copy_code')}
          >
            {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
          </button>
          <button
            onClick={handleDownload}
            className="flex size-7 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
            aria-label={t('aria.download_code')}
          >
            <Download className="size-3.5" />
          </button>
          <button
            onClick={() => setFullscreen(true)}
            className="flex size-7 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
            aria-label={t('aria.fullscreen')}
          >
            <Maximize2 className="size-3.5" />
          </button>
        </div>
      </div>
      {codeContent}
    </div>
  )
}
