import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ImagePreview } from '@/components/bayan/premium/image-preview'

// D4-chat: the remove/upload labels are localized, and translations load
// asynchronously, so pin t() to key echo like the other component suites.
vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (k: string) => k,
    direction: 'ltr',
    language: 'en',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('next/image', () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement> & { fill?: boolean; sizes?: string; unoptimized?: boolean }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={props.src as string} alt={props.alt as string} data-testid="next-image" />
  ),
}))

describe('ImagePreview', () => {
  const onRemove = vi.fn()

  it('returns null when images array is empty', () => {
    const { container } = render(<ImagePreview images={[]} onRemove={onRemove} />)
    expect(container.innerHTML).toBe('')
  })

  it('renders uploaded images with preview', () => {
    const images = [
      { tempId: 't1', preview: 'https://example.com/img1.jpg', uploaded: { id: 'i1', url: 'https://example.com/img1.jpg', width: 100, height: 100 } },
      { tempId: 't2', preview: 'https://example.com/img2.jpg', uploaded: { id: 'i2', url: 'https://example.com/img2.jpg', width: 200, height: 200 } },
    ]
    render(<ImagePreview images={images} onRemove={onRemove} />)
    const thumbnails = screen.getAllByTestId('next-image')
    expect(thumbnails).toHaveLength(2)
    expect(thumbnails[0].getAttribute('src')).toBe('https://example.com/img1.jpg')
    expect(thumbnails[1].getAttribute('src')).toBe('https://example.com/img2.jpg')
  })

  it('calls onRemove with correct tempId when X is clicked', () => {
    const images = [
      { tempId: 't1', preview: 'https://example.com/img1.jpg', uploaded: { id: 'i1', url: 'https://example.com/img1.jpg', width: 100, height: 100 } },
    ]
    render(<ImagePreview images={images} onRemove={onRemove} />)
    fireEvent.click(screen.getByLabelText('aria.remove_image'))
    expect(onRemove).toHaveBeenCalledWith('t1')
  })

  it('shows loading spinner for uploading images', () => {
    const images = [
      { tempId: 't1', preview: 'blob:...', uploading: true },
    ]
    render(<ImagePreview images={images} onRemove={onRemove} />)
    expect(screen.queryByTestId('next-image')).toBeNull()
    expect(screen.getByLabelText('aria.remove_image')).toBeTruthy()
  })

  it('shows error indicator for failed uploads', () => {
    const images = [
      { tempId: 't1', preview: 'blob:...', error: true },
    ]
    render(<ImagePreview images={images} onRemove={onRemove} />)
    expect(screen.queryByTestId('next-image')).toBeNull()
    expect(screen.getByText('!')).toBeTruthy()
  })

  it('renders correct number of remove buttons', () => {
    const images = [
      { tempId: 't1', preview: 'a.jpg', uploaded: { id: 'i1', url: 'a.jpg', width: 10, height: 10 } },
      { tempId: 't2', preview: 'b.jpg', uploading: true },
      { tempId: 't3', preview: 'c.jpg', error: true },
    ]
    render(<ImagePreview images={images} onRemove={onRemove} />)
    expect(screen.getAllByLabelText('aria.remove_image')).toHaveLength(3)
  })
})
