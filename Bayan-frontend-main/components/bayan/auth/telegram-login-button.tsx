'use client'

import { useEffect, useRef } from 'react'
import type { TelegramLoginPayload } from '@/lib/api/auth'

export interface TelegramWidgetUser {
  id: number | string
  first_name: string
  last_name?: string
  username?: string
  photo_url?: string
  auth_date: number | string
  hash: string
}

interface Props {
  botUsername: string
  onAuth: (payload: TelegramLoginPayload) => void
}

declare global {
  interface Window {
    onBayanTelegramAuth?: (user: TelegramWidgetUser) => void
  }
}

const CALLBACK_NAME = 'onBayanTelegramAuth'

export function TelegramLoginButton({ botUsername, onAuth }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const onAuthRef = useRef(onAuth)
  onAuthRef.current = onAuth

  useEffect(() => {
    window[CALLBACK_NAME] = (user: TelegramWidgetUser) => {
      onAuthRef.current({
        auth_data: {
          id: String(user.id),
          first_name: user.first_name,
          ...(user.last_name ? { last_name: user.last_name } : {}),
          ...(user.username ? { username: user.username } : {}),
          ...(user.photo_url ? { photo_url: user.photo_url } : {}),
          auth_date: String(user.auth_date),
          hash: user.hash,
        },
      })
    }

    const container = containerRef.current
    if (!container) return

    const script = document.createElement('script')
    script.src = 'https://telegram.org/js/telegram-widget.js?22'
    script.async = true
    script.setAttribute('data-telegram-login', botUsername)
    script.setAttribute('data-size', 'large')
    script.setAttribute('data-radius', '12')
    script.setAttribute('data-onauth', `${CALLBACK_NAME}(user)`)
    script.setAttribute('data-request-access', '')
    container.appendChild(script)

    return () => {
      script.remove()
      delete window[CALLBACK_NAME]
    }
  }, [botUsername])

  return <div ref={containerRef} className="flex min-h-10 justify-center" data-testid="telegram-login-widget" />
}
