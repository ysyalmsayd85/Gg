import type { Metadata } from 'next'
import { generatePageMetadata } from '@/lib/i18n/route-metadata'
import { DiscoverScreen } from "@/components/discover/discover-screen"
import { FeatureDisabled } from "@/components/feature-disabled"
import { isFeatureEnabled } from '@/lib/feature-flags'

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata('/discover')
}

export default function DiscoverPage() {
  if (!isFeatureEnabled('DISCOVER_API')) {
    return <FeatureDisabled />
  }

  return <DiscoverScreen />
}
