import '@testing-library/jest-dom'
import 'fake-indexeddb/auto'

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}))

// Mock next-themes
vi.mock('next-themes', () => ({
  useTheme: () => ({
    theme: 'light',
    setTheme: vi.fn(),
    themes: ['light', 'dark', 'system'],
  }),
  ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
}))

// Mock IntersectionObserver for framer-motion
if (typeof globalThis.IntersectionObserver === 'undefined') {
  globalThis.IntersectionObserver = class MockIntersectionObserver {
    readonly root: Element | Document | null = null
    readonly rootMargin: string = ''
    readonly thresholds: ReadonlyArray<number> = []
    constructor() {}
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords(): IntersectionObserverEntry[] { return [] }
  } as unknown as typeof IntersectionObserver
}

// Mock window.matchMedia (not implemented in jsdom)
if (typeof globalThis.matchMedia === 'undefined') {
  globalThis.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

// Phase 4.1: jsdom cannot perform cross-document navigation ("Not implemented:
// navigation to another Document"). Stub window.location's navigation sinks so
// any unmocked assign/replace/reload in a component under test degrades to a
// tracked no-op instead of aborting the whole vitest run. All other location
// properties (href/pathname/origin/...) are left intact. Tests that need full
// control can still Object.defineProperty(window, 'location', ...) as before.
if (typeof globalThis.location !== 'undefined' && typeof window !== 'undefined') {
  const realLocation = window.location
  const navSpy: { assign: ReturnType<typeof vi.fn>; replace: ReturnType<typeof vi.fn>; reload: ReturnType<typeof vi.fn> } = {
    assign: vi.fn(),
    replace: vi.fn(),
    reload: vi.fn(),
  }
  // Proxy the real location so reads (href/pathname/origin/...) still return
  // real values, but the navigation sinks become tracked no-ops.
  const locationProxy = new Proxy(realLocation, {
    get(target, prop) {
      if (prop === 'assign' || prop === 'replace' || prop === 'reload') {
        return navSpy[prop]
      }
      return Reflect.get(target, prop)
    },
    set(target, prop, value) {
      return Reflect.set(target, prop, value)
    },
  })
  Object.defineProperty(window, 'location', {
    value: locationProxy,
    writable: true,
    configurable: true,
  })
}
