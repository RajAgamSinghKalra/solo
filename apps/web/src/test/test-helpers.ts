import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';

const EMULATOR_HOST = 'localhost';
const EMULATOR_PORT = 8080;
const TEST_PROJECT_ID = 'demo-solo-console';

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
