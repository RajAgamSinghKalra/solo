import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './apps/web/src'),
      '@shared': path.resolve(__dirname, './packages/shared/src'),
      '@ui': path.resolve(__dirname, './packages/ui/src'),
      '@ai': path.resolve(__dirname, './packages/ai-core/src'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts', './apps/web/src/test/setup.ts'],
    include: [
      'packages/shared/src/**/*.unit.test.ts',
      'apps/web/src/**/*.unit.test.ts',
      'apps/web/src/**/*.integration.test.ts',
      'apps/web/src/**/*.unit.test.tsx',
      'apps/web/src/**/*.emulator.integration.test.ts',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      all: true,
      include: [
        'packages/shared/src/validation/helpers.ts',
        'packages/shared/src/types/ai-action.types.ts',
        'packages/shared/src/firestore/converters.ts',
        'apps/web/src/stores/gamificationStore.ts',
        'apps/web/src/stores/taskStore.ts',
        'apps/web/src/stores/layoutStore.ts',
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});
