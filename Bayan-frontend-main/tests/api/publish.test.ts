import { describe, it, expect, vi, beforeEach } from 'vitest'
import { publishApi } from '@/lib/api/publish'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))

describe('publishApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('submitBook calls POST /library/submit with payload', async () => {
    const mockPost = vi.mocked(apiClient.post)
    const payload = { title: 'Test Book', author: 'Author', file_url: 'https://r2.example.com/file.pdf', license_type: 'open_source' }
    mockPost.mockResolvedValue({ data: { id: '1', ...payload, status: 'pending' } })

    await publishApi.submitBook(payload)

    expect(mockPost).toHaveBeenCalledWith('/library/submit', payload)
  })

  it('getMySubmissions calls GET /library/submissions with params', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { submissions: [] } })

    await publishApi.getMySubmissions({ limit: 10, offset: 5 })

    expect(mockGet).toHaveBeenCalledWith('/library/submissions', { params: { limit: 10, offset: 5 } })
  })

  it('getMySubmissions works with no params', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { submissions: [] } })

    await publishApi.getMySubmissions()

    expect(mockGet).toHaveBeenCalledWith('/library/submissions', { params: undefined })
  })

  it('getUploadUrl calls POST /library/upload-url with file info', async () => {
    const mockPost = vi.mocked(apiClient.post)
    const file = { filename: 'book.pdf', size_bytes: 1024, content_type: 'application/pdf' }
    mockPost.mockResolvedValue({ data: { items: [{ filename: 'book.pdf', object_key: 'key', upload_url: 'https://r2.example.com/upload', error: null }] } })

    await publishApi.getUploadUrl(file)

    expect(mockPost).toHaveBeenCalledWith('/library/upload-url', { files: [file] })
  })
})
