// @vitest-environment node

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import type { Firestore } from 'firebase/firestore';
import { clearEmulatorData } from '@/test/test-helpers';
import { TaskRepository } from './taskRepository';

const TEST_PROJECT_ID = 'demo-solo-console';
const TEST_USER_ID = 'integration-user';
const __dirname = dirname(fileURLToPath(import.meta.url));
const FIRESTORE_RULES_PATH = resolve(__dirname, '../../../../../firebase/firestore.rules');
const hasFirestoreEmulator = typeof process.env.FIRESTORE_EMULATOR_HOST === 'string';
const describeEmulator = hasFirestoreEmulator ? describe : describe.skip;

describeEmulator('TaskRepository (Firestore emulator)', () => {
  let testEnv: RulesTestEnvironment;
  let db: Firestore;
  let repository: TaskRepository;

  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: TEST_PROJECT_ID,
      firestore: {
        host: 'localhost',
        port: 8080,
        rules: readFileSync(FIRESTORE_RULES_PATH, 'utf8'),
      },
    });

    db = testEnv.authenticatedContext(TEST_USER_ID).firestore();
    repository = new TaskRepository(db);
  });

  beforeEach(async () => {
    await clearEmulatorData();
  });

  afterAll(async () => {
    await testEnv?.cleanup();
  });

  it('creates and retrieves a task', async () => {
    const createdTask = await repository.create(TEST_USER_ID, {
      title: 'Test Task',
      difficulty: 'C',
    });

    expect(createdTask.id).toBeTruthy();
    expect(createdTask.status).toBe('backlog');

    const retrievedTask = await repository.getById(TEST_USER_ID, createdTask.id);
    expect(retrievedTask).not.toBeNull();
    expect(retrievedTask?.title).toBe('Test Task');
    expect(retrievedTask?.difficulty).toBe('C');
  });

  it('supports batch updates, status moves, and batch delete', async () => {
    const created = await repository.createMany(TEST_USER_ID, [
      { title: 'Task A', difficulty: 'D' },
      { title: 'Task B', difficulty: 'B' },
    ]);

    await repository.updateMany(TEST_USER_ID, [
      { taskId: created[0].id, updates: { title: 'Task A Updated' } },
      { taskId: created[1].id, updates: { estimateMinutes: 90 } },
    ]);

    await repository.moveManyToStatus(
      TEST_USER_ID,
      created.map((task) => task.id),
      'today'
    );

    const first = await repository.getById(TEST_USER_ID, created[0].id);
    const second = await repository.getById(TEST_USER_ID, created[1].id);

    expect(first?.title).toBe('Task A Updated');
    expect(first?.status).toBe('today');
    expect(second?.estimateMinutes).toBe(90);
    expect(second?.status).toBe('today');

    await repository.deleteMany(
      TEST_USER_ID,
      created.map((task) => task.id)
    );
    const deletedFirst = await repository.getById(TEST_USER_ID, created[0].id);
    const deletedSecond = await repository.getById(TEST_USER_ID, created[1].id);

    expect(deletedFirst).toBeNull();
    expect(deletedSecond).toBeNull();
  });
});
