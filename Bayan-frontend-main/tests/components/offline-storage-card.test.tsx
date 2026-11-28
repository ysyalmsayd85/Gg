import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { OfflineStorageCard } from '@/components/library/offline-storage-card'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string, params?: Record<string, string | number>) => {
      const map: Record<string, string> = {
        'library.offline_storage_title': 'التخزين دون اتصال',
        'library.offline_storage_books': `${String(params?.count ?? '')} كتب متاحة دون اتصال`,
        'library.offline_storage_usage': `${String(params?.used ?? '')} من ${String(params?.quota ?? '')}`,
        'library.offline_storage_unavailable': 'استخدام مساحة التخزين غير متاح',
      }
      return map[key] ?? key
    },
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

function setStorageEstimate(estimate: { usage?: number; quota?: number } | undefined) {
  Object.defineProperty(navigator, 'storage', {
    configurable: true,
    value:
      estimate === undefined
        ? undefined
        : { estimate: vi.fn().mockResolvedValue(estimate) },
  })
}

beforeEach(() => {
  setStorageEstimate(undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('OfflineStorageCard', () => {
  it('shows the book count and default keys when the browser lacks storage estimates', () => {
    render(<OfflineStorageCard count={3} />)
    expect(screen.getByText('التخزين دون اتصال')).toBeTruthy()
    expect(screen.getByText('3 كتب متاحة دون اتصال')).toBeTruthy()
    expect(screen.getByText('استخدام مساحة التخزين غير متاح')).toBeTruthy()
  })

  it('renders usage vs quota once navigator.storage responds', async () => {
    setStorageEstimate({ usage: 5242880, quota: 1073741824 })
    render(<OfflineStorageCard count={1} />)
    await waitFor(() => {
      expect(screen.getByText('5.0 MB من 1.0 GB')).toBeTruthy()
    })
  })
})