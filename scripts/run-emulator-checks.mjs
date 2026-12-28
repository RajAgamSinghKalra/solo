import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import process from 'node:process';

const require = createRequire(import.meta.url);
const vitest = join(dirname(require.resolve('vitest/package.json')), 'vitest.mjs');
const steps = [
  [
    vitest,
    'run',
    '--config',
    'vitest.config.ts',
    '--environment',
    'node',
    'apps/web/src/lib/repositories/taskRepository.emulator.integration.test.ts',
  ],
  ['firebase/tests/security-rules.test.mjs'],
  ['scripts/benchmark-firestore.mjs'],
];

for (const args of steps) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', env: process.env });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
