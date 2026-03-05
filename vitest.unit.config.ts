import { defineConfig } from 'vitest/config';
import baseConfig from './vitest.config';

const baseTest = baseConfig.test ?? {};

export default defineConfig({
  ...baseConfig,
  test: {
    ...baseTest,
    include: [
      'packages/shared/src/**/*.unit.test.ts',
      'apps/web/src/**/*.unit.test.ts',
      'apps/web/src/**/*.unit.test.tsx',
    ],
    exclude: [
      ...(baseTest.exclude ?? []),
      'apps/web/src/**/*.integration.test.ts',
      'apps/web/src/**/*.emulator.integration.test.ts',
    ],
  },
});
