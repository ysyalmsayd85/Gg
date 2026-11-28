import type { Metadata } from 'next'
import { generatePageMetadata } from '@/lib/i18n/route-metadata'
import LibrarySubmissionsPage from './page.client'

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata('/library/submissions')
}

export default function LibrarySubmissionsPageWrapper() {
  return <LibrarySubmissionsPage />
}
