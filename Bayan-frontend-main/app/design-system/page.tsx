import type { Metadata } from 'next'
import { generatePageMetadata } from '@/lib/i18n/route-metadata'
import ShowcasePage from './page.client'

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata('/design-system')
}

export default function DesignSystemPage() {
  return <ShowcasePage />
}
