import type { Metadata } from 'next'
import { AuthorScreen } from '@/components/author/author-screen'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ name: string }>
}): Promise<Metadata> {
  const { name } = await params
  const decoded = decodeURIComponent(name)
  return { title: `${decoded} — Bayan`, description: `Books by ${decoded}` }
}

export default async function Page({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params
  return <AuthorScreen name={decodeURIComponent(name)} />
}
