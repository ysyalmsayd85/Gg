import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { PremiumInputArea } from '@/components/bayan/premium/input-area'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (k: string) => k,
    direction: 'ltr',
    language: 'en',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/lib/hooks/use-rtl', () => ({
  useRTL: () => ({ direction: 'ltr', isRTL: false }),
}))

vi.mock('@/lib/api/books', () => ({
  booksApi: { search: vi.fn().mockResolvedValue({ data: { items: [] } }) },
}))

const uploadResult = { id: 'i1', url: 'blob:img', width: 40, height: 40 }

vi.mock('@/components/bayan/premium/image-upload-button', () => ({
  ImageUploadButton: ({
    onUpload,
  }: {
    onUpload: (r: { id: string; url: string; width: number; height: number }) => void
  }) => (
    <button type="button" aria-label="aria.upload_image" onClick={() => onUpload(uploadResult)} />
  ),
}))

const noop = () => {}

function renderArea(props: Partial<React.ComponentProps<typeof PremiumInputArea>> = {}) {
  const onSend = vi.fn()
  const utils = render(<PremiumInputArea value="" onChange={noop} onSend={onSend} {...props} />)
  return { ...utils, onSend }
}

describe('Phase 6 chat input area — send gating and limits', () => {
  it('offers the mic, not Send, while the composer is empty', () => {
    renderArea()
    expect(screen.queryByRole('button', { name: 'aria.send_message' })).toBeNull()
    expect(screen.getByRole('button', { name: 'aria.voice_input' })).toBeTruthy()
  })

  it('swaps the mic for Send once there is text', () => {
    renderArea({ value: 'hello' })
    expect(screen.getByRole('button', { name: 'aria.send_message' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'aria.voice_input' })).toBeNull()
  })

  it('sends the pending images even when there is no text', () => {
    const { onSend } = renderArea({ value: '' })
    fireEvent.click(screen.getByRole('button', { name: 'aria.upload_image' }))
    expect(screen.getByRole('button', { name: 'aria.send_message' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'aria.send_message' }))
    expect(onSend).toHaveBeenCalledOnce()
    expect(onSend.mock.calls[0][0]).toEqual([uploadResult])
  })

  it('blocks Send while streaming and shows Stop instead', () => {
    renderArea({ value: 'hi', isStreaming: true })
    expect(screen.queryByRole('button', { name: 'aria.send_message' })).toBeNull()
    expect(screen.getByRole('button', { name: 'aria.stop_generating' })).toBeTruthy()
  })

  it('aborts the stream when Stop is pressed', () => {
    const onCancel = vi.fn()
    renderArea({ value: 'hi', isStreaming: true, onCancel })
    fireEvent.click(screen.getByRole('button', { name: 'aria.stop_generating' }))
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('disables the composer while history is loading', () => {
    renderArea({ disabled: true })
    expect(screen.getByRole('textbox')).toBeDisabled()
  })

  it('counts characters and points the composer at the counter', () => {
    renderArea({ value: 'abcde' })
    expect(screen.getByText('5/2000')).toBeTruthy()
    expect(screen.getByRole('textbox').getAttribute('aria-describedby')).toBe('chat-char-count')
  })

  it('caps the textarea past the soft limit so the over-limit state is reachable', () => {
    // maxLength + 100: the user can overshoot so the counter can show the
    // destructive over-limit state instead of the draft being silently cut.
    renderArea({ value: 'x'.repeat(2001), maxLength: 2000 })
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).maxLength).toBe(2100)
    expect(screen.getByText('2001/2000')).toBeTruthy()
  })

  it('blocks Send once the composer is over the character limit', () => {
    renderArea({ value: 'x'.repeat(2001), maxLength: 2000 })
    expect(screen.queryByRole('button', { name: 'aria.send_message' })).toBeNull()
  })

  it('does not submit an over-limit draft with Enter', () => {
    const { onSend } = renderArea({ value: 'x'.repeat(2001), maxLength: 2000 })
    fireEvent.submit(screen.getByRole('form'))
    expect(onSend).not.toHaveBeenCalled()
  })

  it('exposes the attach-book, AI context, and image affordances', () => {
    renderArea()
    expect(screen.getByRole('button', { name: 'bayan.ai_context_title' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'bayan.attach_book' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'aria.upload_image' })).toBeTruthy()
  })

  it('removes an attached book through its labelled control', () => {
    const onClearBook = vi.fn()
    renderArea({
      value: 'hi',
      attachedBook: { id: '1', title: 'Book', author: 'Author', cover: '' },
      onClearBook,
    })
    fireEvent.click(screen.getByRole('button', { name: 'aria.remove_attachment' }))
    expect(onClearBook).toHaveBeenCalledOnce()
  })
})