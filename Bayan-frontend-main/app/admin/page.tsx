import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { generatePageMetadata } from '@/lib/i18n/route-metadata'
import { AdminContainer } from './admin-container'
import { FeatureDisabled } from '@/components/feature-disabled'
import { isFeatureEnabled } from '@/lib/feature-flags'
import { isServerAuthenticated } from '@/lib/auth/server'

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata('/admin')
}

export default async function Page() {
  if (!isFeatureEnabled('ADMIN_EXTENDED')) {
    return <FeatureDisabled />
  }

  // Server-side gate: refuse to render privileged HTML when no session cookie
  // is present. (Backend still enforces the real authorization on API calls.)
  if (!(await isServerAuthenticated())) {
    redirect('/auth?redirect=/admin')
  }

  return <AdminContainer />
}
