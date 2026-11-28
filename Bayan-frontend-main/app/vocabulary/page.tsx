import type { Metadata } from 'next'
import { generatePageMetadata } from '@/lib/i18n/route-metadata'
import Page from './page.client'

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata('/vocabulary')
}

export default function VocabularyRoute() {
  return <Page />
}
