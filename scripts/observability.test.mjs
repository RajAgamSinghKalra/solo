import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import process from 'node:process';

async function loadText(path) {
  return readFile(path, 'utf8');
}

async function loadJson(path) {
  const raw = await loadText(path);
  return JSON.parse(raw);
}

async function testSentryDependency() {
  const webPackage = await loadJson('apps/web/package.json');
  const dependencies = webPackage.dependencies ?? {};
  assert.ok(
    typeof dependencies['@sentry/react'] === 'string',
    'apps/web must include @sentry/react dependency'
  );
  console.warn('PASS sentry dependency');
}

async function testBootstrapWiring() {
  const main = await loadText('apps/web/src/main.tsx');
  assert.ok(main.includes('initObservability()'), 'main.tsx should initialize observability');
  assert.ok(
    main.includes('Sentry.ErrorBoundary'),
    'main.tsx should wrap app in Sentry.ErrorBoundary'
  );
  console.warn('PASS bootstrap wiring');
}

async function testObservabilityModule() {
  const observability = await loadText('apps/web/src/lib/observability.ts');
  assert.ok(
    observability.includes('Sentry.init('),
    'observability module should initialize sentry'
  );
  assert.ok(
    observability.includes('logFirebaseAnalyticsEvent'),
    'observability module should report Firebase analytics events'
  );
  assert.ok(
    observability.includes('PerformanceObserver'),
    'observability module should capture browser performance metrics'
  );
  console.warn('PASS observability module');
}

async function testFirebaseAnalyticsUserWiring() {
  const firebase = await loadText('apps/web/src/lib/firebase.ts');
  assert.ok(
    firebase.includes('setFirebaseAnalyticsUserId'),
    'firebase helper should expose analytics user-id wiring'
  );
  console.warn('PASS firebase analytics user wiring');
}

async function testSystemLogIntegration() {
  const widget = await loadText('apps/web/src/components/widgets/SystemLogWidget.tsx');
  assert.ok(
    widget.includes('useSystemLogStore'),
    'SystemLogWidget should consume runtime observability logs'
  );
  assert.ok(
    widget.includes('runtimeEntries'),
    'SystemLogWidget should merge runtime entries with sync/firestore entries'
  );
  console.warn('PASS system log integration');
}

async function testEnvTypingAndDocs() {
  const viteEnv = await loadText('apps/web/src/vite-env.d.ts');
  assert.ok(viteEnv.includes('VITE_SENTRY_DSN'), 'vite env typing should include VITE_SENTRY_DSN');
  assert.ok(
    viteEnv.includes('VITE_FIREBASE_MEASUREMENT_ID'),
    'vite env typing should include VITE_FIREBASE_MEASUREMENT_ID'
  );

  const docs = await loadText('docs/OBSERVABILITY.md');
  assert.ok(docs.includes('# Observability Guide'), 'docs/OBSERVABILITY.md should exist');
  assert.ok(
    docs.includes('pnpm test:observability'),
    'observability doc should include test command'
  );
  console.warn('PASS env typing + docs');
}

async function main() {
  await testSentryDependency();
  await testBootstrapWiring();
  await testObservabilityModule();
  await testFirebaseAnalyticsUserWiring();
  await testSystemLogIntegration();
  await testEnvTypingAndDocs();
  console.warn('PASS observability checks complete');
}

main().catch((error) => {
  console.error('FAIL observability checks');
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
