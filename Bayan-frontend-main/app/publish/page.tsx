import type { Metadata } from 'next'
import { generatePageMetadata } from '@/lib/i18n/route-metadata'
import PublishPage from './page.client'

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata('/publish')
}

export default function PublishPageWrapper() {
  return <PublishPage />
}
