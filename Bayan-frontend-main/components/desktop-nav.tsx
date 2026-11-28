'use client'

import { usePathname, useRouter } from 'next/navigation'
import { LayoutGrid, Compass, Library, MessageCircle, User, Shield, Languages } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'
import { useIsAdmin } from '@/lib/hooks/use-is-admin'
import { FEATURE_FLAGS } from '@/lib/feature-flags'

export function DesktopNav() {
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
      className="hidden lg:flex items-center gap-1 border-b border-border/50 bg-background/80 backdrop-blur-sm sticky top-0 z-50"
    >
      <div className="mx-auto flex max-w-5xl items-center gap-1 px-4 py-2 w-full">
        <span className="font-heading text-lg font-extrabold text-primary mr-4 rtl:ml-4 rtl:mr-0">
          بيان
        </span>
        <div className="flex items-center gap-1">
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
                className={cn(
                  'relative flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-[transform,background-color,color] duration-200 ease-out hover:scale-[1.02] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                  isActive
                    ? 'text-primary bg-primary/10'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                )}
              >
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-2 h-0.5 rounded-full bg-primary" />
                )}
                <Icon size={18} />
                <span className="hidden xl:inline" suppressHydrationWarning>
                  {label}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
