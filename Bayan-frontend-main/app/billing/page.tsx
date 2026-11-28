import type { Metadata } from 'next'
import { generatePageMetadata } from '@/lib/i18n/route-metadata'
import BillingPage from './page.client'

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata('/billing')
}

export default function BillingPageWrapper() {
  return <BillingPage />
}
