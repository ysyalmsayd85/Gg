# Bayan Design System

## Stack
Next.js 16 + React 19 + Tailwind CSS 4 + shadcn/ui

## Core Primitives (`components/ui/`)

| Component | File | Variants/Props |
|-----------|------|----------------|
| Button | `button.tsx` | `default`, `destructive`, `outline`, `secondary`, `ghost`, `link` + `size: default/sm/lg/icon` |
| Input | `input.tsx` | `hasError` prop, `aria-invalid`, `aria-describedby` for error association |
| Sheet | `sheet.tsx` | `side: top/bottom/left/right` — Base UI Dialog-powered |
| Toggle | `toggle.tsx` | `role="switch"`, `aria-checked`, `focus-visible` ring |
| DropdownMenu | `dropdown-menu.tsx` | Base UI Menu — full keyboard nav, focus management, ARIA |
| EmptyState | `empty-state.tsx` | `icon`, `title`, `description` props |
| Skeleton | `skeleton.tsx` | Shimmer animation via CSS |

## Shared Patterns (`components/*.tsx`)

| Component | File | Purpose |
|-----------|------|---------|
| OfflineBanner | `offline-banner.tsx` | Fixed-top slide-in banner on `offline` event |
| AdaptiveImage | `adaptive-image.tsx` | Connection-quality-aware `next/image` wrapper |
| PageTransition | `page-transition.tsx` | RTL-aware animated page wrapper |
| ScrollToTop | `scroll-to-top.tsx` | FAB with progress ring |
| InstallBanner | `install-banner.tsx` | PWA install prompt |
| BottomNav | `bottom-nav.tsx` | Mobile bottom navigation bar |

## Hooks (`lib/hooks/`)

| Hook | File | Purpose |
|------|------|---------|
| `useLanguage` | `use-language.ts` | i18n + direction (RTL/LTR) |
| `useReducedData` | `use-reduced-data.ts` | `prefers-reduced-data` media query |
| `useReadingSync` | `use-reading-sync.ts` | Background sync for reading progress |
| `useThemeColor` | `use-theme-color.ts` | Dynamic PWA theme-color meta tag |
| `useApiError` | `use-api-error.ts` | Error code → Arabic message |

## Color System

- **Primary:** `oklch(0.43 0.22 270)` (~indigo)
- **Secondary/gold:** `oklch(0.75 0.15 80)` (~amber)
- **Status tokens:** `--success`, `--warning`, `--info` (light + dark variants with `-bg` suffix)
- **Category colors:** Defined in `lib/data/category-colors.ts` (48 categories, oklch bg + hex fg)
- **P3 gamut:** `@media (dynamic-range: high)` block enhances primary/secondary colors
- **High-contrast:** `hc:` utilities on category cards (`.hc:ring-2`, `.hc:ring-foreground/30`)

## Accessibility

- All icon-only buttons must have `aria-label`
- Dynamic content uses `aria-live="polite"` regions
- Category grid supports `role="listbox"` + arrow-key navigation (RTL-aware)
- Toolbar buttons receive `tabIndex={-1}` when hidden
- Modals use `role="dialog"`, `aria-modal="true"`, focus trap, Escape-to-close
- Skip link at root (`#main-content`) for keyboard users
- Toast notifications have `aria-live="polite"` / `role="alert"`
- `prefers-reduced-data` respected for background animations
- `prefers-reduced-motion` respected for all animations

## Testing Patterns

See `tests/stores/auth-store.test.ts` and `tests/hooks/use-auth.test.ts` for reference patterns.
