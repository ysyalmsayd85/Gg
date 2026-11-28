import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AdvancedFilterDrawer } from '@/components/explore/advanced-filter-drawer'
import type { CategoryNode, LanguageOption } from '@/lib/types/explore'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string) => key,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

// Collapse/expand is driven by AnimatePresence. Stub it so children unmount
// synchronously instead of lingering through the 0.2s exit animation.
vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
  },
}))

// YearRangeSlider is exercised on its own in year-range-slider.test.tsx; here we
// only need the drawer's wiring to it (bounds + value + change).
vi.mock('@/components/explore/year-range-slider', () => ({
  YearRangeSlider: (props: { min: number; max: number; value: [number, number]; onChange: (v: [number, number]) => void }) => (
    <div
      data-testid="year-slider"
      data-min={props.min}
      data-max={props.max}
      data-value={JSON.stringify(props.value)}
    >
      <button data-testid="year-set" onClick={() => props.onChange([1950, 2000])}>
        set years
      </button>
    </div>
  ),
}))

const categoryTree: CategoryNode[] = [
  {
    id: 'c1',
    name: 'Fiction',
    count: 1200,
    children: [
      { id: 'c1-1', name: 'Arabic Novels', count: 300 },
      { id: 'c1-2', name: 'Sci-Fi', count: 150 },
    ],
  },
  { id: 'c2', name: 'History', count: 0 },
  { id: 'c3', name: 'Science', count: 42 },
]

const languageOptions: LanguageOption[] = [
  { id: 'ar', label: 'العربية' },
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Español' },
]

function renderDrawer(overrides: Partial<React.ComponentProps<typeof AdvancedFilterDrawer>> = {}) {
  const props = {
    open: true,
    onClose: vi.fn(),
    categoryTree,
    selectedCategories: [] as string[],
    onToggleCategory: vi.fn(),
    languageOptions,
    selectedLanguages: [] as string[],
    onToggleLanguage: vi.fn(),
    yearBounds: { min: 1900, max: 2026 },
    yearRange: [1900, 2026] as [number, number],
    ...overrides,
  }
  const view = render(<AdvancedFilterDrawer {...props} />)
  return { ...props, view }
}

describe('AdvancedFilterDrawer', () => {
  it('renders the three filter sections and the footer actions', () => {
    renderDrawer()
    expect(screen.getByText('explore.advanced_filters')).toBeInTheDocument()
    expect(screen.getByText('nav.categories')).toBeInTheDocument()
    expect(screen.getByText('settings.language')).toBeInTheDocument()
    expect(screen.getByText('book.pub_year')).toBeInTheDocument()
    expect(screen.getByText('explore.reset')).toBeInTheDocument()
    expect(screen.getByText('explore.show_results')).toBeInTheDocument()
  })

  it('expands top-level nodes by default and renders their children', () => {
    renderDrawer()
    // Depth-0 nodes start expanded, so their children are in the DOM.
    expect(screen.getByText('Arabic Novels')).toBeInTheDocument()
    expect(screen.getByText('Sci-Fi')).toBeInTheDocument()
  })

  it('collapses and re-expands a node, hiding its children', () => {
    renderDrawer()
    const collapse = screen.getByLabelText('explore.collapse')
    fireEvent.click(collapse)
    expect(screen.queryByText('Arabic Novels')).not.toBeInTheDocument()
    expect(screen.getByLabelText('explore.expand')).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText('explore.expand'))
    expect(screen.getByText('Arabic Novels')).toBeInTheDocument()
  })

  it('toggles a top-level category', () => {
    const onToggleCategory = vi.fn()
    renderDrawer({ onToggleCategory })
    fireEvent.click(screen.getByText('Fiction'))
    expect(onToggleCategory).toHaveBeenCalledWith('c1')
  })

  it('toggles a nested child category', () => {
    const onToggleCategory = vi.fn()
    renderDrawer({ onToggleCategory })
    fireEvent.click(screen.getByText('Sci-Fi'))
    expect(onToggleCategory).toHaveBeenCalledWith('c1-2')
  })

  it('marks selected categories with a check indicator', () => {
    renderDrawer({ selectedCategories: ['c2'] })
    // The selected row's checkbox span gets the primary background class and a
    // check glyph; unselected rows keep the plain card border.
    const checked = document.body.querySelector('.bg-primary.text-primary-foreground')
    expect(checked).toBeTruthy()
    expect(checked?.querySelector('svg')).toBeTruthy()
  })

  it('renders a locale-formatted count only when count > 0', () => {
    renderDrawer()
    // SheetContent renders in a portal, so assert against document.body.
    // Counts go through getIntlLocale('ar') → 'ar-EG' → Arabic-Indic digits.
    const text = document.body.textContent ?? ''
    expect(text).toContain('(١٬٢٠٠)') // c1 = 1200
    expect(text).toContain('(٤٢)') // c3 = 42
    // c2 has count 0 and must not render a count badge at all.
    expect(text).not.toContain('(0)')
    expect(text).not.toContain('(٠)')
  })

  it('toggles languages and reflects selection via aria-pressed', () => {
    const onToggleLanguage = vi.fn()
    renderDrawer({ onToggleLanguage, selectedLanguages: ['en'] })

    const en = screen.getByRole('button', { name: 'English' })
    expect(en).toHaveAttribute('aria-pressed', 'true')
    const ar = screen.getByRole('button', { name: 'العربية' })
    expect(ar).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(ar)
    expect(onToggleLanguage).toHaveBeenCalledWith('ar')
  })

  it('passes year bounds and range to the slider and forwards changes', () => {
    const onYearRangeChange = vi.fn()
    renderDrawer({
      yearBounds: { min: 1950, max: 2020 },
      yearRange: [1960, 2000],
      onYearRangeChange,
    })

    const slider = screen.getByTestId('year-slider')
    expect(slider).toHaveAttribute('data-min', '1950')
    expect(slider).toHaveAttribute('data-max', '2020')
    expect(JSON.parse(slider.getAttribute('data-value')!)).toEqual([1960, 2000])

    fireEvent.click(screen.getByTestId('year-set'))
    expect(onYearRangeChange).toHaveBeenCalledWith([1950, 2000])
  })

  it('invokes onApply and onReset from the footer', () => {
    const onApply = vi.fn()
    const onReset = vi.fn()
    renderDrawer({ onApply, onReset })

    fireEvent.click(screen.getByText('explore.show_results'))
    expect(onApply).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByText('explore.reset'))
    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('does not fire onApply when Reset is pressed', () => {
    const onApply = vi.fn()
    const onReset = vi.fn()
    renderDrawer({ onApply, onReset })
    fireEvent.click(screen.getByText('explore.reset'))
    expect(onReset).toHaveBeenCalledTimes(1)
    expect(onApply).not.toHaveBeenCalled()
  })

  it('renders nothing when closed', () => {
    renderDrawer({ open: false })
    expect(screen.queryByText('explore.advanced_filters')).not.toBeInTheDocument()
  })

  it('handles an empty category tree and empty language list', () => {
    const { container } = render(
      <AdvancedFilterDrawer
        open
        onClose={vi.fn()}
        categoryTree={[]}
        selectedCategories={[]}
        onToggleCategory={vi.fn()}
        languageOptions={[]}
        selectedLanguages={[]}
        onToggleLanguage={vi.fn()}
        yearBounds={{ min: 1900, max: 2026 }}
        yearRange={[1900, 2026]}
      />,
    )
    expect(container).toBeTruthy()
    expect(screen.getByText('explore.advanced_filters')).toBeInTheDocument()
  })
})
