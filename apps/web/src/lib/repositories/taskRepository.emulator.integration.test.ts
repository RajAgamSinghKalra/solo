// @vitest-environment node

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { disableNetwork, enableNetwork, doc, onSnapshot, type Firestore } from 'firebase/firestore';
import { clearEmulatorData } from '@/test/test-helpers';
import { TaskRepository } from './taskRepository';

const TEST_PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-solo-console';
const TEST_USER_ID = 'integration-user';
const __dirname = dirname(fileURLToPath(import.meta.url));
const FIRESTORE_RULES_PATH = resolve(__dirname, '../../../../../firebase/firestore.rules');
const hasFirestoreEmulator = typeof process.env.FIRESTORE_EMULATOR_HOST === 'string';
const describeEmulator = hasFirestoreEmulator ? describe : describe.skip;

describeEmulator('TaskRepository (Firestore emulator)', () => {
  let testEnv: RulesTestEnvironment;
  let db: Firestore;
  let repository: TaskRepository;

  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || 'localhost:8080').split(':');

  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: TEST_PROJECT_ID,
      firestore: {
        host,
        port: Number(port),
        rules: readFileSync(FIRESTORE_RULES_PATH, 'utf8'),
      },
    });

    db = testEnv.authenticatedContext(TEST_USER_ID).firestore();
    repository = new TaskRepository(db);
  });

  beforeEach(async () => {
    await enableNetwork(db);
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
  it('queues an offline update and synchronizes it after reconnecting', async () => {
    const created = await repository.create(TEST_USER_ID, {
      title: 'Offline edit',
      difficulty: 'C',
    });
    const taskRef = doc(db, 'users', TEST_USER_ID, 'tasks', created.id);
    let latest = '';
    let firstSnapshot!: () => void;
    const ready = new Promise<void>((resolve) => {
      firstSnapshot = resolve;
    });
    const stop = onSnapshot(taskRef, (snapshot) => {
      latest = snapshot.data()?.title ?? '';
      firstSnapshot();
    });
    await ready;
    await disableNetwork(db);
    const pending = repository.update(TEST_USER_ID, created.id, { title: 'Queued edit' });
    try {
      await vi.waitFor(() => expect(latest).toBe('Queued edit'));
    } finally {
      await enableNetwork(db);
    }
    await pending;
    stop();
    expect((await repository.getById(TEST_USER_ID, created.id))?.title).toBe('Queued edit');
  });

  it('preserves independent fields changed by two authenticated clients', async () => {
    const otherDb = testEnv.authenticatedContext(TEST_USER_ID).firestore();
    const other = new TaskRepository(otherDb);
    const created = await repository.create(TEST_USER_ID, { title: 'Original', difficulty: 'C' });
    await Promise.all([
      repository.update(TEST_USER_ID, created.id, { title: 'Edited title' }),
      other.update(TEST_USER_ID, created.id, { priority: 5 }),
    ]);
    const updated = await repository.getById(TEST_USER_ID, created.id);
    expect(updated?.title).toBe('Edited title');
    expect(updated?.priority).toBe(5);
  });

  it('denies access to another user through the repository', async () => {
    const created = await repository.create(TEST_USER_ID, { title: 'Private', difficulty: 'D' });
    const other = new TaskRepository(testEnv.authenticatedContext('different-user').firestore());
    await expect(other.getById(TEST_USER_ID, created.id)).rejects.toMatchObject({
      code: 'permission-denied',
    });
    await expect(
      other.update(TEST_USER_ID, created.id, { title: 'Unauthorized' })
    ).rejects.toMatchObject({ code: 'permission-denied' });
  });

  it('preserves an explicit zero-minute estimate for single and batch creation', async () => {
    const first = await repository.create(TEST_USER_ID, {
      title: 'Single',
      difficulty: 'D',
      estimateMinutes: 0,
    });
    const [second] = await repository.createMany(TEST_USER_ID, [
      { title: 'Batch', difficulty: 'D', estimateMinutes: 0 },
    ]);
    expect((await repository.getById(TEST_USER_ID, first.id))?.estimateMinutes).toBe(0);
    expect((await repository.getById(TEST_USER_ID, second.id))?.estimateMinutes).toBe(0);
  });
});
