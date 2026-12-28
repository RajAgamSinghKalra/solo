/**
 * Firestore Security Rules — Integration Tests
 *
 * Runs against the Firebase emulator. Start emulators first:
 *   pnpm dev:emulators
 *
 * Then run:
 *   node firebase/tests/security-rules.test.mjs
 */

import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, addDoc } from 'firebase/firestore';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import process from 'node:process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rulesPath = resolve(__dirname, '..', 'firestore.rules');
const rules = readFileSync(rulesPath, 'utf8');

let testEnv;
let passed = 0;
let failed = 0;
const results = [];

// ── Helpers ────────────────────────────────────
async function test(name, fn) {
  try {
    await fn();
    passed++;
    results.push(`  ✅ ${name}`);
  } catch (err) {
    failed++;
    results.push(`  ❌ ${name}\n     ${err.message}`);
  }
}

function authContext(uid) {
  return testEnv.authenticatedContext(uid).firestore();
}

function unauthContext() {
  return testEnv.unauthenticatedContext().firestore();
}

// ── Valid document factories ───────────────────
function validProfile(uid) {
  return {
    uid,
    email: `${uid}@test.com`,
    displayName: 'Test User',
    photoURL: null,
    level: 1,
    totalXP: 0,
    currentXP: 0,
    streakDays: 0,
    longestStreak: 0,
    theme: 'dark',
    defaultPresetId: null,
    notificationsEnabled: true,
    offlineModeEnabled: false,
    createdAt: new Date(),
    lastLoginAt: new Date(),
  };
}

function validTask(uid) {
  return {
    userId: uid,
    title: 'Test Quest',
    description: '',
    status: 'backlog',
    difficulty: 'D',
    xpReward: 25,
    estimateMinutes: 30,
    tags: [],
    category: null,
    priority: 3,
    source: 'manual',
    scheduledBlock: null,
    dueDate: null,
    completedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

// ── Setup ──────────────────────────────────────
async function setup() {
  testEnv = await initializeTestEnvironment({
    projectId: process.env.GCLOUD_PROJECT || 'demo-solo-console',
    firestore: {
      rules,
      host: (process.env.FIRESTORE_EMULATOR_HOST || 'localhost:8080').split(':')[0],
      port: Number((process.env.FIRESTORE_EMULATOR_HOST || 'localhost:8080').split(':')[1]),
    },
  });
}

async function teardown() {
  await testEnv.cleanup();
}

// ── Test suites ────────────────────────────────
async function runTests() {
  console.log('\n🔒 Firestore Security Rules Tests\n');

  // ─── User Profile ───────────────────────────

  console.log('📋 User Profile');

  await test('Owner can create their own profile', async () => {
    const db = authContext('userA');
    await assertSucceeds(setDoc(doc(db, 'users', 'userA'), validProfile('userA')));
  });

  await test('Owner can read their own profile', async () => {
    const db = authContext('userA');
    await assertSucceeds(getDoc(doc(db, 'users', 'userA')));
  });

  await test('Owner can update their own profile', async () => {
    const db = authContext('userA');
    await assertSucceeds(updateDoc(doc(db, 'users', 'userA'), { displayName: 'Updated Name' }));
  });

  await test("User CANNOT read another user's profile", async () => {
    const db = authContext('userB');
    await assertFails(getDoc(doc(db, 'users', 'userA')));
  });

  await test("User CANNOT write to another user's profile", async () => {
    const db = authContext('userB');
    await assertFails(setDoc(doc(db, 'users', 'userA'), validProfile('userB')));
  });

  await test('Unauthenticated user CANNOT read any profile', async () => {
    const db = unauthContext();
    await assertFails(getDoc(doc(db, 'users', 'userA')));
  });

  await test('Profile with empty displayName is rejected', async () => {
    const db = authContext('userC');
    const bad = { ...validProfile('userC'), displayName: '' };
    await assertFails(setDoc(doc(db, 'users', 'userC'), bad));
  });

  await test('Profile with negative level is rejected', async () => {
    const db = authContext('userD');
    const bad = { ...validProfile('userD'), level: -1 };
    await assertFails(setDoc(doc(db, 'users', 'userD'), bad));
  });

  await test('Profile CANNOT be deleted', async () => {
    const db = authContext('userA');
    await assertFails(deleteDoc(doc(db, 'users', 'userA')));
  });

  // ─── Tasks ──────────────────────────────────

  console.log('\n⚔️  Tasks');

  await test('Owner can create a task', async () => {
    const db = authContext('userA');
    await assertSucceeds(addDoc(collection(db, 'users', 'userA', 'tasks'), validTask('userA')));
  });

  await test('Owner can read their tasks', async () => {
    const db = authContext('userA');
    // setDoc to have a known ID then read it
    await setDoc(doc(db, 'users', 'userA', 'tasks', 'task1'), validTask('userA'));
    await assertSucceeds(getDoc(doc(db, 'users', 'userA', 'tasks', 'task1')));
  });

  await test("User CANNOT read another user's tasks", async () => {
    const db = authContext('userB');
    await assertFails(getDoc(doc(db, 'users', 'userA', 'tasks', 'task1')));
  });

  await test("User CANNOT create task in another user's collection", async () => {
    const db = authContext('userB');
    await assertFails(addDoc(collection(db, 'users', 'userA', 'tasks'), validTask('userB')));
  });

  await test('Task with empty title is rejected', async () => {
    const db = authContext('userA');
    const bad = { ...validTask('userA'), title: '' };
    await assertFails(addDoc(collection(db, 'users', 'userA', 'tasks'), bad));
  });

  await test('Task with title > 200 chars is rejected', async () => {
    const db = authContext('userA');
    const bad = { ...validTask('userA'), title: 'x'.repeat(201) };
    await assertFails(addDoc(collection(db, 'users', 'userA', 'tasks'), bad));
  });

  await test('Task with invalid status is rejected', async () => {
    const db = authContext('userA');
    const bad = { ...validTask('userA'), status: 'invalid' };
    await assertFails(addDoc(collection(db, 'users', 'userA', 'tasks'), bad));
  });

  await test('Task with invalid difficulty is rejected', async () => {
    const db = authContext('userA');
    const bad = { ...validTask('userA'), difficulty: 'X' };
    await assertFails(addDoc(collection(db, 'users', 'userA', 'tasks'), bad));
  });

  await test('Task with xpReward > 1000 is rejected', async () => {
    const db = authContext('userA');
    const bad = { ...validTask('userA'), xpReward: 1001 };
    await assertFails(addDoc(collection(db, 'users', 'userA', 'tasks'), bad));
  });

  await test('Task with priority out of 1-5 is rejected', async () => {
    const db = authContext('userA');
    const bad = { ...validTask('userA'), priority: 6 };
    await assertFails(addDoc(collection(db, 'users', 'userA', 'tasks'), bad));
  });

  await test('Task with spoofed userId is rejected', async () => {
    const db = authContext('userA');
    const bad = { ...validTask('userA'), userId: 'userB' };
    await assertFails(addDoc(collection(db, 'users', 'userA', 'tasks'), bad));
  });

  await test('Owner can delete their task', async () => {
    const db = authContext('userA');
    await assertSucceeds(deleteDoc(doc(db, 'users', 'userA', 'tasks', 'task1')));
  });

  // ─── Events (append-only) ──────────────────

  console.log('\n📝 Events (append-only)');

  await test('Owner can create an event', async () => {
    const db = authContext('userA');
    await assertSucceeds(
      addDoc(collection(db, 'users', 'userA', 'events'), {
        userId: 'userA',
        type: 'task_completed',
        timestamp: new Date(),
        data: { taskId: 'task1' },
      })
    );
  });

  await test('Events CANNOT be updated', async () => {
    const db = authContext('userA');
    await setDoc(doc(db, 'users', 'userA', 'events', 'evt1'), {
      userId: 'userA',
      type: 'test',
      timestamp: new Date(),
    });
    // The setDoc above actually creates. Now try update:
    await assertFails(updateDoc(doc(db, 'users', 'userA', 'events', 'evt1'), { type: 'hacked' }));
  });

  await test('Events CANNOT be deleted', async () => {
    const db = authContext('userA');
    await assertFails(deleteDoc(doc(db, 'users', 'userA', 'events', 'evt1')));
  });

  await test("User CANNOT create event in another user's log", async () => {
    const db = authContext('userB');
    await assertFails(
      addDoc(collection(db, 'users', 'userA', 'events'), {
        userId: 'userB',
        type: 'malicious',
        timestamp: new Date(),
      })
    );
  });

  // ─── Unauthenticated catch-all ─────────────

  console.log('\n🚫 Unauthenticated access');

  await test('Unauthenticated CANNOT read tasks', async () => {
    const db = unauthContext();
    await assertFails(getDoc(doc(db, 'users', 'userA', 'tasks', 'task1')));
  });

  await test('Unauthenticated CANNOT write tasks', async () => {
    const db = unauthContext();
    await assertFails(addDoc(collection(db, 'users', 'userA', 'tasks'), validTask('anon')));
  });

  await test('Unauthenticated CANNOT access unknown collection', async () => {
    const db = unauthContext();
    await assertFails(getDoc(doc(db, 'secret', 'doc1')));
  });
}

// ── Main ───────────────────────────────────────
try {
  await setup();
  await runTests();
} catch (err) {
  console.error('Setup/test error:', err);
} finally {
  results.forEach((r) => console.log(r));
  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`  ${passed} passed, ${failed} failed`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
  await teardown();
  process.exit(failed > 0 ? 1 : 0);
}
