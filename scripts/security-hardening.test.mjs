import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import process from 'node:process';

async function loadJson(path) {
  const raw = await readFile(path, 'utf8');
  return JSON.parse(raw);
}

async function loadText(path) {
  return readFile(path, 'utf8');
}

function getHeaderMap(headerEntries) {
  return new Map(headerEntries.map((entry) => [entry.key.toLowerCase(), entry.value]));
}

async function testFirebaseHostingHeaders() {
  const firebaseConfig = await loadJson('firebase/firebase.json');
  const hosting = firebaseConfig.hosting;
  assert.ok(hosting, 'firebase hosting config is required');
  assert.ok(Array.isArray(hosting.headers), 'hosting.headers must be configured');

  const wildcardHeader = hosting.headers.find((rule) => rule.source === '**');
  assert.ok(wildcardHeader, "hosting.headers must include source '**'");
  assert.ok(Array.isArray(wildcardHeader.headers), "wildcard header rule must define 'headers'");

  const headerMap = getHeaderMap(wildcardHeader.headers);
  const requiredHeaders = [
    'content-security-policy',
    'strict-transport-security',
    'x-frame-options',
    'x-content-type-options',
    'referrer-policy',
    'permissions-policy',
    'cross-origin-opener-policy',
    'cross-origin-resource-policy',
  ];

  for (const key of requiredHeaders) {
    assert.ok(headerMap.has(key), `missing required security header: ${key}`);
  }

  const csp = headerMap.get('content-security-policy');
  assert.ok(csp && typeof csp === 'string', 'content-security-policy header must be a string');
  const requiredDirectives = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "worker-src 'self' blob:",
  ];

  for (const directive of requiredDirectives) {
    assert.ok(csp.includes(directive), `csp is missing directive: ${directive}`);
  }

  console.warn('PASS firebase hosting headers + csp');
}

async function testViteSecurityHeaders() {
  const viteConfig = await loadText('apps/web/vite.config.ts');
  assert.ok(
    viteConfig.includes('securityHeaders'),
    'vite config should define shared securityHeaders'
  );
  assert.ok(viteConfig.includes('server:'), 'vite config should define server');
  assert.ok(viteConfig.includes('preview:'), 'vite config should define preview');
  assert.ok(
    viteConfig.includes("'X-Frame-Options': 'DENY'"),
    'vite headers should include X-Frame-Options'
  );
  assert.ok(
    viteConfig.includes("'X-Content-Type-Options': 'nosniff'"),
    'vite headers should include X-Content-Type-Options'
  );
  console.warn('PASS vite security headers');
}

async function testWindowsRuntimeValidation() {
  const runtime = await loadText('apps/web/src/lib/ai/windowsAiRuntime.ts');
  assert.ok(
    runtime.includes('function assertLoopbackBaseUrl'),
    'windows runtime should validate loopback base URL'
  );
  assert.ok(
    runtime.includes('function assertTokenFormat'),
    'windows runtime should validate token format'
  );
  assert.ok(
    runtime.includes("if (!path.startsWith('/v1/'))"),
    'windows runtime should restrict request paths'
  );
  console.warn('PASS windows runtime validation');
}

async function testWindowsServiceSecurity() {
  const server = await loadText('apps/windows-ai-service/src/server.js');
  assert.ok(server.includes("const HOST = '127.0.0.1'"), 'windows service must bind to loopback');
  assert.ok(
    server.includes('ensureTokenAuthorized(req)'),
    'windows service must enforce token auth'
  );
  assert.ok(
    server.includes('if (!isLoopback(req))'),
    'windows service must enforce loopback client check'
  );
  assert.ok(
    server.includes("'Cache-Control': 'no-store'"),
    'windows service should return no-store headers'
  );
  console.warn('PASS windows service security');
}

async function testChecklistDoc() {
  const checklist = await loadText('docs/SECURITY_CHECKLIST.md');
  assert.ok(checklist.includes('# Security Hardening Checklist'), 'checklist doc should exist');
  assert.ok(checklist.includes('- [x]'), 'checklist doc should include completed checklist items');
  assert.ok(checklist.includes('pnpm test:security'), 'checklist doc should include test command');
  console.warn('PASS security checklist doc');
}

async function main() {
  await testFirebaseHostingHeaders();
  await testViteSecurityHeaders();
  await testWindowsRuntimeValidation();
  await testWindowsServiceSecurity();
  await testChecklistDoc();
  console.warn('PASS security hardening checks complete');
}

main().catch((error) => {
  console.error('FAIL security hardening checks');
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
