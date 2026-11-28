import { describe, it, expect, vi, beforeEach } from 'vitest'
import { chatApi } from '@/lib/api/chat'
import { fetchWithAuth } from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  refreshTokens: vi.fn(),
  getAccessToken: vi.fn().mockReturnValue(null),
  fetchWithAuth: vi.fn(),
}))

describe('chatApi.uploadImage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('uploads image and returns response data', async () => {
    const mockResponse = {
      id: 'img-1',
      url: 'https://example.com/image.jpg',
      width: 800,
      height: 600,
      alt: 'test',
    }
    vi.mocked(fetchWithAuth).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockResponse),
    } as Response)

    const file = new File(['dummy'], 'test.jpg', { type: 'image/jpeg' })
    const result = await chatApi.uploadImage(file)

    expect(fetchWithAuth).toHaveBeenCalledWith(
      expect.stringContaining('/chat/images/upload'),
      expect.objectContaining({ method: 'POST' }),
    )
    expect(result).toEqual(mockResponse)
  })

  it('sends FormData with the file', async () => {
    vi.mocked(fetchWithAuth).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'img-2', url: '', width: 0, height: 0 }),
    } as Response)

    const file = new File(['content'], 'photo.png', { type: 'image/png' })
    await chatApi.uploadImage(file)

    const callArgs = vi.mocked(fetchWithAuth).mock.calls[0]
    const body = callArgs[1]?.body as FormData
    expect(body.get('file')).toBe(file)
  })

  it('throws on non-ok response', async () => {
    vi.mocked(fetchWithAuth).mockResolvedValue({
      ok: false,
      status: 413,
      text: () => Promise.resolve('File too large'),
    } as Response)

    const file = new File(['big'], 'big.jpg', { type: 'image/jpeg' })
    await expect(chatApi.uploadImage(file)).rejects.toThrow('File too large')
  })

  it('throws default message when response text is empty', async () => {
    vi.mocked(fetchWithAuth).mockResolvedValue({
      ok: false,
      status: 500,
      text: () => Promise.resolve(''),
    } as Response)

    const file = new File(['data'], 'img.jpg', { type: 'image/jpeg' })
    await expect(chatApi.uploadImage(file)).rejects.toThrow('Image upload failed: 500')
  })
})

describe('chatApi.sendMessageStream with images', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('includes images in request body when provided', async () => {
    vi.mocked(fetchWithAuth).mockResolvedValue({
      ok: true,
      body: null,
    } as Response)

    const images = [{ id: 'img-1', url: 'https://example.com/img.jpg', width: 100, height: 100, alt: 'test' }]
    await chatApi.sendMessageStream('hello', [], undefined, undefined, images)

    const callArgs = vi.mocked(fetchWithAuth).mock.calls[0]
    const body = JSON.parse(callArgs[1]?.body as string)
    expect(body.images).toEqual(images)
  })

  it('does not include images key when images is undefined', async () => {
    vi.mocked(fetchWithAuth).mockResolvedValue({
      ok: true,
      body: null,
    } as Response)

    await chatApi.sendMessageStream('hello', [])

    const callArgs = vi.mocked(fetchWithAuth).mock.calls[0]
    const body = JSON.parse(callArgs[1]?.body as string)
    expect(body.images).toBeUndefined()
  })

  it('does not include images key when images is empty', async () => {
    vi.mocked(fetchWithAuth).mockResolvedValue({
      ok: true,
      body: null,
    } as Response)

    await chatApi.sendMessageStream('hello', [], undefined, undefined, [])

    const callArgs = vi.mocked(fetchWithAuth).mock.calls[0]
    const body = JSON.parse(callArgs[1]?.body as string)
    expect(body.images).toBeUndefined()
  })
})
