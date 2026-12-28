import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDocs, query, orderBy, limit, writeBatch } from 'firebase/firestore';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import process from 'node:process';

const endpoint = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!endpoint || !projectId?.startsWith('demo-')) {
  throw new Error('Benchmark requires FIRESTORE_EMULATOR_HOST and a demo-* GCLOUD_PROJECT.');
}
const [host, portText] = endpoint.split(':');
if (!['127.0.0.1', 'localhost'].includes(host) || !Number(portText)) {
  throw new Error('Benchmark requires a local Firestore emulator.');
}
const rules = await readFile(new URL('../firebase/firestore.rules', import.meta.url), 'utf8');
const env = await initializeTestEnvironment({
  projectId,
  firestore: { host, port: Number(portText), rules },
});
const user = 'benchmark-user';
const database = env.authenticatedContext(user).firestore();
const tasks = collection(database, 'users', user, 'tasks');
const now = new Date();
const count = 250;
try {
  const batch = writeBatch(database);
  for (let i = 0; i < count; i += 1) {
    batch.set(doc(tasks, `sample-${i}`), {
      userId: user,
      title: `Synthetic task ${i}`,
      status: 'backlog',
      difficulty: 'D',
      xpReward: 20,
      createdAt: now,
    });
  }
  const writeStart = performance.now();
  await batch.commit();
  const writeMs = performance.now() - writeStart;
  const times = [];
  for (let i = 0; i < 15; i += 1) {
    const started = performance.now();
    const result = await getDocs(query(tasks, orderBy('createdAt', 'desc'), limit(count)));
    if (result.size !== count) throw new Error(`Expected ${count} tasks, received ${result.size}`);
    times.push(performance.now() - started);
  }
  times.sort((a, b) => a - b);
  console.log(
    JSON.stringify(
      {
        scope: 'local Firestore emulator, synthetic data',
        tasks: count,
        batchWriteMs: Math.round(writeMs * 10) / 10,
        queryRuns: times.length,
        queryP50Ms: Math.round(times[7] * 10) / 10,
        queryP95Ms: Math.round(times[14] * 10) / 10,
      },
      null,
      2
    )
  );
} finally {
  await env.cleanup();
}
