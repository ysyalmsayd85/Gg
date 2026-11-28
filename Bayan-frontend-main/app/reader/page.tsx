import type { Metadata } from 'next'
import { generatePageMetadata } from '@/lib/i18n/route-metadata'
import Page from './page.client'

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata('/reader')
}

export default async function ReaderPage({
  searchParams,
}: {
  searchParams: Promise<{ bookId?: string }>
}) {
  const { bookId } = await searchParams
  return <Page bookId={bookId ?? null} />
}
