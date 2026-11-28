import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'
import nextPlugin from '@next/eslint-plugin-next'
import reactHooksPlugin from 'eslint-plugin-react-hooks'
import importPlugin from 'eslint-plugin-import'

export default defineConfig([
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.opencode/**',
      '**/floorplan/**',
      '**/*.d.ts',
      'next.config.mjs',
      'postcss.config.mjs',
      '**/pnpm-lock.yaml',
    ],
  },
  {
    languageOptions: {
      globals: {
        console: 'readonly',
        document: 'readonly',
        window: 'readonly',
        localStorage: 'readonly',
        sessionStorage: 'readonly',
        navigator: 'readonly',
        fetch: 'readonly',
        URL: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly',
        performance: 'readonly',
        location: 'readonly',
        process: 'readonly',
        module: 'readonly',
        BroadcastChannel: 'readonly',
        CustomEvent: 'readonly',
        RequestInit: 'readonly',
        Response: 'readonly',
        Headers: 'readonly',
        Request: 'readonly',
        AbortController: 'readonly',
        IntersectionObserver: 'readonly',
        ResizeObserver: 'readonly',
      },
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-undef': 'error',
      'no-console': 'warn',
      'prefer-const': 'error',
    },
  },
  {
    // Without an explicit config object covering these extensions, ESLint's
    // flat-config default `files` (js/mjs/cjs) means the TypeScript source —
    // the whole app, components/lib AND tests/e2e — was silently unlinted and
    // `pnpm lint` exited 0 having checked almost nothing. This block is what
    // makes G2 a real gate.
    files: ['**/*.ts', '**/*.tsx'],
    extends: [tseslint.configs.recommended],
    // The source already carries `eslint-disable` directives naming
    // `react-hooks/exhaustive-deps`, `@next/next/no-img-element`, `import/first`
    // and `no-eval`. With no plugin registered, ESLint reported every one of
    // them as "Definition for rule ... was not found", which is a hard error.
    // Registering the plugins makes those directives resolve. Their rules stay
    // off: adopting a new lint policy is a separate decision from making G2
    // real, and enabling them here would add ~190 pre-existing findings across
    // the whole repo.
    plugins: {
      '@next/next': nextPlugin,
      'react-hooks': reactHooksPlugin,
      import: importPlugin,
    },
    linterOptions: {
      // ...and with the rules off those same directives are "unused". They are
      // kept: they document intent for whenever the rules are switched on.
      reportUnusedDisableDirectives: 'off',
    },
    rules: {
      // TypeScript itself reports unresolved identifiers and unused bindings
      // with full type information (G1), so the base JS rules are redundant
      // and `no-undef` is actively wrong on TS.
      'no-undef': 'off',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // Test and story code intentionally reaches for ambient browser APIs
      // that the base `globals` block does not enumerate, plus the Playwright
      // and Vitest injected globals.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-unused-expressions': 'off',
      // Reporting every `Function`-typed parameter is noise on a codebase that
      // models middleware/callback signatures with it; `no-unsafe-*` type-aware
      // rules stay on.
      '@typescript-eslint/no-unsafe-function-type': 'off',
      // `console.error`/`console.warn` are the reporting channel in error
      // boundaries and in instrumentation, so only the debugging channel is
      // flagged.
      'no-console': ['warn', { allow: ['error', 'warn'] }],
    },
  },
  {
    // Playwright specs run in Node (test runner) but also drive a browser, and
    // they use the fixtures Playwright injects.
    files: ['tests/**/*.ts', 'tests/**/*.tsx', 'tests/**/*.mjs', 'playwright.config.ts'],
    languageOptions: {
      globals: {
        process: 'readonly',
        console: 'readonly',
        Buffer: 'readonly',
        __dirname: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        fetch: 'readonly',
        URL: 'readonly',
        TextEncoder: 'readonly',
        TextDecoder: 'readonly',
      },
    },
    rules: {
      // `console.log` in a test is diagnostic output (or the thing being
      // asserted on), not product noise.
      'no-console': 'off',
    },
  },
  {
    // Dev-only instrumentation. Every `console` call in these modules sits
    // behind an `isDev` / `!optedIn` guard or is the reporting channel of the
    // module itself — they are the diagnostics the flag exists to produce, so
    // the debugging-channel rule does not apply.
    files: [
      'lib/api/refresh-instrumentation.ts',
      'lib/hooks/use-dev-analytics.ts',
      'lib/hooks/use-web-vitals.ts',
    ],
    rules: {
      'no-console': 'off',
    },
  },
  {
    files: ['public/sw.js', 'public/sw-version.js'],
    languageOptions: {
      globals: {
        self: 'readonly',
        caches: 'readonly',
        fetch: 'readonly',
        Request: 'readonly',
        Response: 'readonly',
        addEventListener: 'readonly',
        clients: 'readonly',
        location: 'readonly',
        URL: 'readonly',
        Set: 'readonly',
      },
      sourceType: 'script',
    },
    rules: {
      'no-undef': 'off',
    },
  },
  {
    // public/offline.js runs in a PAGE context (loaded by the offline shell,
    // not by the service worker) — give it the browser globals the base config
    // does not define (self/caches/indexedDB) so strict linting still applies.
    files: ['public/offline.js'],
    languageOptions: {
      globals: {
        self: 'readonly',
        caches: 'readonly',
        indexedDB: 'readonly',
        addEventListener: 'readonly',
      },
      sourceType: 'script',
    },
  },
])
