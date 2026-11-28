import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ReportDialog } from '@/components/reader/report-dialog'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const mockReportBook = vi.fn()
vi.mock('@/lib/api/report', () => ({
  reportApi: {
    reportBook: (...args: any[]) => mockReportBook(...args),
  },
}))

describe('ReportDialog', () => {
  const onClose = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    mockReportBook.mockResolvedValue({ data: { id: 'r1', status: 'pending' } })
  })

  it('renders when open', () => {
    render(<ReportDialog open={true} onClose={onClose} bookId={1} />)
    expect(screen.getByText('report.title')).toBeTruthy()
  })

  it('does not render when closed', () => {
    render(<ReportDialog open={false} onClose={onClose} bookId={1} />)
    expect(screen.queryByText('report.title')).toBeNull()
  })

  it('calls onClose when clicking close button', () => {
    render(<ReportDialog open={true} onClose={onClose} bookId={1} />)
    const buttons = screen.getAllByRole('button')
    const xButton = buttons.find(b => b.querySelector('svg'))
    expect(xButton).toBeTruthy()
    if (xButton) fireEvent.click(xButton)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('shows submit button disabled when no reason selected', () => {
    render(<ReportDialog open={true} onClose={onClose} bookId={1} />)
    const submitBtn = screen.getByText('report.submit').closest('button')!
    expect(submitBtn).toBeDisabled()
  })

  it('submits report when reason is selected and submit clicked', async () => {
    render(<ReportDialog open={true} onClose={onClose} bookId={1} />)
    const select = screen.getByRole('combobox')
    fireEvent.change(select, { target: { value: 'copyright' } })
    fireEvent.click(screen.getByText('report.submit'))
    await waitFor(() => {
      expect(mockReportBook).toHaveBeenCalledWith(1, { reason: 'copyright', description: undefined })
    })
  })

  it('shows submitted state after successful report', async () => {
    mockReportBook.mockResolvedValue({ data: { id: 'r1', status: 'pending' } })
    render(<ReportDialog open={true} onClose={onClose} bookId={1} />)
    const select = screen.getByRole('combobox')
    fireEvent.change(select, { target: { value: 'copyright' } })
    fireEvent.click(screen.getByText('report.submit'))
    await waitFor(() => {
      expect(screen.getByText('report.thanks')).toBeTruthy()
    })
  })

  it('shows error when submission fails', async () => {
    mockReportBook.mockRejectedValue(new Error('Network error'))
    render(<ReportDialog open={true} onClose={onClose} bookId={1} />)
    const select = screen.getByRole('combobox')
    fireEvent.change(select, { target: { value: 'copyright' } })
    fireEvent.click(screen.getByText('report.submit'))
    await waitFor(() => {
      expect(screen.getByText('report.error')).toBeTruthy()
    })
  })

  it('resets state when closed and reopened', async () => {
    mockReportBook.mockResolvedValue({ data: { id: 'r1', status: 'pending' } })
    const { rerender } = render(<ReportDialog open={true} onClose={onClose} bookId={1} />)
    const select = screen.getByRole('combobox')
    fireEvent.change(select, { target: { value: 'inappropriate' } })
    fireEvent.click(screen.getByText('report.submit'))
    await waitFor(() => {
      expect(screen.getByText('report.thanks')).toBeTruthy()
    })
    rerender(<ReportDialog open={false} onClose={onClose} bookId={1} />)
    rerender(<ReportDialog open={true} onClose={onClose} bookId={1} />)
    expect(screen.queryByText('report.thanks')).toBeNull()
    expect(screen.getByText('report.title')).toBeTruthy()
  })

  it('resets state when handleClose is called', async () => {
    mockReportBook.mockResolvedValue({ data: { id: 'r1', status: 'pending' } })
    render(<ReportDialog open={true} onClose={onClose} bookId={1} />)
    const select = screen.getByRole('combobox')
    fireEvent.change(select, { target: { value: 'inappropriate' } })
    fireEvent.click(screen.getByText('report.submit'))
    await waitFor(() => {
      expect(screen.getByText('report.thanks')).toBeTruthy()
    })
    fireEvent.click(screen.getByText('common.close'))
    expect(onClose).toHaveBeenCalled()
  })
})
