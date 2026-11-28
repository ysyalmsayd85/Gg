import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'ltr', language: 'en', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('@/lib/api/chat', () => ({
  chatApi: {
    uploadImage: vi.fn(),
  },
}))

import { ImageUploadButton } from '@/components/bayan/premium/image-upload-button'
import { chatApi } from '@/lib/api/chat'

describe('ImageUploadButton', () => {
  const onUpload = vi.fn()
  const onError = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders upload button with correct aria-label', () => {
    render(<ImageUploadButton onUpload={onUpload} onError={onError} />)
    expect(screen.getByLabelText('aria.upload_image')).toBeTruthy()
  })

  it('opens file input on click', () => {
    render(<ImageUploadButton onUpload={onUpload} onError={onError} />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    const clickSpy = vi.spyOn(input, 'click')
    fireEvent.click(screen.getByLabelText('aria.upload_image'))
    expect(clickSpy).toHaveBeenCalled()
  })

  it('calls uploadImage on file select and invokes onUpload', async () => {
    vi.mocked(chatApi.uploadImage).mockResolvedValue({
      id: 'img-1',
      url: 'https://example.com/img.jpg',
      width: 800,
      height: 600,
    })

    render(<ImageUploadButton onUpload={onUpload} onError={onError} />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    const file = new File(['data'], 'test.jpg', { type: 'image/jpeg' })
    Object.defineProperty(input, 'files', { value: [file] })
    fireEvent.change(input)

    await waitFor(() => {
      expect(chatApi.uploadImage).toHaveBeenCalledWith(file)
      expect(onUpload).toHaveBeenCalledWith({
        id: 'img-1',
        url: 'https://example.com/img.jpg',
        width: 800,
        height: 600,
      })
    })
  })

  it('calls onError when file exceeds max size', async () => {
    render(<ImageUploadButton onUpload={onUpload} onError={onError} maxFileSizeBytes={100} />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    const bigFile = new File(['x'.repeat(200)], 'big.jpg', { type: 'image/jpeg' })
    Object.defineProperty(input, 'files', { value: [bigFile] })
    fireEvent.change(input)

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith('bayan.image_too_large')
      expect(chatApi.uploadImage).not.toHaveBeenCalled()
    })
  })

  it('calls onError when file is not an image', async () => {
    render(<ImageUploadButton onUpload={onUpload} onError={onError} />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    const textFile = new File(['data'], 'readme.txt', { type: 'text/plain' })
    Object.defineProperty(input, 'files', { value: [textFile] })
    fireEvent.change(input)

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith('bayan.image_invalid_type')
      expect(chatApi.uploadImage).not.toHaveBeenCalled()
    })
  })

  it('calls onError when upload fails', async () => {
    vi.mocked(chatApi.uploadImage).mockRejectedValue(new Error('Network error'))

    render(<ImageUploadButton onUpload={onUpload} onError={onError} />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    const file = new File(['data'], 'test.jpg', { type: 'image/jpeg' })
    Object.defineProperty(input, 'files', { value: [file] })
    fireEvent.change(input)

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith('Network error')
    })
  })

  it('disables button when disabled prop is true', () => {
    render(<ImageUploadButton onUpload={onUpload} onError={onError} disabled />)
    expect(screen.getByLabelText('aria.upload_image')).toBeDisabled()
  })
})
