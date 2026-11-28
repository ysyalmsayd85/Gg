import { describe, it, expect } from 'vitest'
import { NextRequest } from 'next/server'
import { middleware } from '@/middleware'

function requestTo(pathname: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(new URL(pathname, 'https://bayan.example'), { headers })
}

describe('language cookie (L-28 / Stage 5.10)', () => {
  it('sets Secure + SameSite=Lax when detecting a language', async () => {
    const response = middleware(requestTo('/discover', { 'accept-language': 'en-US,en;q=0.9' }))
    const cookies = response.headers.get('set-cookie') ?? ''
    expect(cookies).toContain('bayan_language=')
    expect(cookies.toLowerCase()).toContain('secure')
    expect(cookies.toLowerCase()).toContain('samesite=lax')
  })

  it('does not overwrite an existing language cookie', async () => {
    const req = requestTo('/discover', { 'accept-language': 'en-US' })
    req.cookies.set('bayan_language', 'ar')
    const response = middleware(req)
    const cookies = response.headers.get('set-cookie') ?? ''
    expect(cookies).not.toContain('bayan_language=')
  })
})