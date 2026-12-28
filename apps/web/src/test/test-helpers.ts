import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';

const [EMULATOR_HOST, port] = (process.env.FIRESTORE_EMULATOR_HOST || 'localhost:8080').split(':');
const EMULATOR_PORT = Number(port);
const TEST_PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-solo-console';

let firestoreConnected = false;

export async function clearEmulatorData(): Promise<void> {
  const endpoint = `http://${EMULATOR_HOST}:${EMULATOR_PORT}/emulator/v1/projects/${TEST_PROJECT_ID}/databases/(default)/documents`;

  try {
    const response = await fetch(endpoint, { method: 'DELETE' });
    if (!response.ok) {
      console.warn(`Failed to clear emulator data: ${response.status} ${response.statusText}`);
    }
  } catch (error) {
    console.warn('Error clearing emulator data', error);
  }
}

export async function setupTestEnvironment(): Promise<Firestore> {
  const db = getFirestore();

  if (!firestoreConnected) {
    connectFirestoreEmulator(db, EMULATOR_HOST, EMULATOR_PORT);
    firestoreConnected = true;
  }

  await clearEmulatorData();
  return db;
}
