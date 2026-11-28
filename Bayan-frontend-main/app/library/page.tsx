import type { Metadata } from 'next'
import { generatePageMetadata } from '@/lib/i18n/route-metadata'
import LibraryPage from './page.client'

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata('/library')
}

export default function LibraryPageWrapper() {
  return <LibraryPage />
}
