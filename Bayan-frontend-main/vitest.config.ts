import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    css: false,
    exclude: ['tests/e2e/**', 'node_modules/**', '.next/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'lcov'],
      include: [
        'lib/**/*.ts',
        'lib/**/*.tsx',
        'components/**/*.tsx',
        'components/**/*.ts',
        'app/**/*.tsx',
        'app/**/*.ts',
      ],
      exclude: [
        'lib/types/**',
        'lib/dev-fixtures/**',
        'lib/i18n/**',
        'node_modules/**',
        'tests/**',
      ],
      thresholds: {
        statements: 65,
        branches: 55,
        functions: 62,
        lines: 68,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
})
