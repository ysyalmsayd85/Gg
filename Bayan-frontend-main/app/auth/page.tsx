import type { Metadata } from 'next'
import { generatePageMetadata } from '@/lib/i18n/route-metadata'
import AuthPage from './page.client'

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata('/auth')
}

export const dynamic = 'force-dynamic'

export default function AuthPageWrapper({
  searchParams,
}: {
  searchParams?: { redirect?: string }
}) {
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || ''
  return <AuthPage googleClientId={googleClientId} searchParams={searchParams} />
}