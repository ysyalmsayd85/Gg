'use client'

import { usePathname, useRouter } from 'next/navigation'
import { LayoutGrid, Compass, Library, MessageCircle, User, Shield, Languages } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'
import { useIsAdmin } from '@/lib/hooks/use-is-admin'
import { FEATURE_FLAGS } from '@/lib/feature-flags'

export function BottomNav() {
  const { t, direction } = useLanguage()
  const pathname = usePathname()
  const router = useRouter()
  const isAdmin = useIsAdmin()

  const NAV_ITEMS = [
    { href: '/', label: t('nav.home'), icon: LayoutGrid },
    { href: '/discover', label: t('nav.discover'), icon: Compass },
    { href: '/library', label: t('nav.library'), icon: Library },
    ...(FEATURE_FLAGS.VOCABULARY ? [{ href: '/vocabulary', label: t('nav.vocabulary'), icon: Languages }] : []),
    { href: '/bayan', label: t('nav.bayan_ai'), icon: MessageCircle },
    { href: '/profile', label: t('nav.profile'), icon: User },
    ...(isAdmin ? [{ href: '/admin', label: t('nav.admin'), icon: Shield }] : []),
  ] as const

  const hiddenPrefixes = ['/auth', '/design-system', '/reader']
  if (hiddenPrefixes.some((p) => pathname.startsWith(p))) return null

  return (
    <nav
      dir={direction}
      className="fixed bottom-0 start-0 end-0 z-50 border-t border-border/50 bg-background/80 backdrop-blur-sm lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="mx-auto flex max-w-lg items-center justify-around px-2 py-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === '/'
              ? pathname === '/'
              : pathname.startsWith(href)

          return (
            <button
              key={href}
              type="button"
              onClick={() => router.push(href)}
              className="relative flex flex-col items-center gap-0.5 px-4 py-1.5 transition-[transform] duration-150 ease-out active:scale-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded-lg"
            >
              {isActive && (
                <span className="absolute -top-px left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-primary" />
              )}
              <Icon
                size={22}
                className={cn(
                  'transition-colors',
                  isActive ? 'text-primary' : 'text-muted-foreground',
                )}
              />
              <span
                className={cn(
                  'text-[10px] font-medium transition-colors',
                  isActive ? 'text-primary' : 'text-muted-foreground',
                )}
                suppressHydrationWarning
              >
                {label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
