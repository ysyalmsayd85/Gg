'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { WifiOff } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'

export function OfflineBanner() {
  const [offline, setOffline] = useState(false)
  const { t } = useLanguage()

  useEffect(() => {
    setOffline(!navigator.onLine)
    const on = () => setOffline(false)
    const off = () => setOffline(true)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  return (
    <AnimatePresence>
      {offline && (
        <motion.div
          initial={{ y: -48, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -48, opacity: 0 }}
          className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-warning px-4 py-2 text-sm font-semibold text-warning-foreground shadow-lg"
        >
          <WifiOff className="size-4" />
          <span>{t('common.offline') || 'لا يوجد اتصال بالإنترنت'}</span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
