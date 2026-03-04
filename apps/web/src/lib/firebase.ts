import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';

// ── Config ─────────────────────────────────────────────
// In development with emulators we use a demo project so
// NO production credentials are needed at all.
const useEmulators = import.meta.env.VITE_USE_EMULATORS === 'true';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'demo-solo-console.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'demo-solo-console',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'demo-solo-console.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:000000000000:web:0000000000000000',
};

// ── Initialise ─────────────────────────────────────────
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// ── Emulators ──────────────────────────────────────────
// Ports MUST match firebase.json → emulators section
const EMULATOR_AUTH_PORT = 9099;
const EMULATOR_FIRESTORE_PORT = 8080;

if (useEmulators) {
  connectAuthEmulator(auth, `http://localhost:${EMULATOR_AUTH_PORT}`, {
    disableWarnings: true,
  });
  connectFirestoreEmulator(db, 'localhost', EMULATOR_FIRESTORE_PORT);

  console.warn(
    '[Solo Console] 🔧 Connected to Firebase emulators ' +
      `(Auth :${EMULATOR_AUTH_PORT}, Firestore :${EMULATOR_FIRESTORE_PORT})`
  );
}
