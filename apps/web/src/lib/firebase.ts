import { initializeApp } from 'firebase/app';
import {
  getAnalytics,
  isSupported as isAnalyticsSupported,
  logEvent,
  setUserId as setAnalyticsUserId,
  setAnalyticsCollectionEnabled,
  type Analytics,
} from 'firebase/analytics';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  disableNetwork,
  enableNetwork,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  type Firestore,
} from 'firebase/firestore';

const OFFLINE_MODE_STORAGE_KEY = 'solo.offlineModeEnabled';
const useEmulators = import.meta.env.VITE_USE_EMULATORS === 'true';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'demo-solo-console.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'demo-solo-console',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'demo-solo-console.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:000000000000:web:0000000000000000',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const usesDemoFirebaseConfig =
  firebaseConfig.apiKey === 'demo-api-key' ||
  firebaseConfig.projectId === 'demo-solo-console' ||
  firebaseConfig.authDomain === 'demo-solo-console.firebaseapp.com';

function readStoredOfflineMode(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    return localStorage.getItem(OFFLINE_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeStoredOfflineMode(enabled: boolean): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(OFFLINE_MODE_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage write errors in private browsing or restricted contexts.
  }
}

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

let analyticsInstance: Analytics | null = null;
let analyticsInitPromise: Promise<Analytics | null> | null = null;

let firestorePersistenceEnabled = false;
let firestoreInstance: Firestore;

try {
  firestoreInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({}),
  });
  firestorePersistenceEnabled = true;
} catch {
  // If Firestore was already initialised elsewhere or persistence is unavailable.
  firestoreInstance = getFirestore(app);
}

export const db = firestoreInstance;
export const isFirestorePersistenceEnabled = firestorePersistenceEnabled;

// Connect before exposing either SDK to application code. Never probe first and
// fall back to production: the SDKs reconnect when a local emulator returns.
const EMULATOR_AUTH_PORT = 9099;
const EMULATOR_FIRESTORE_PORT = 8080;
const EMULATOR_HOST = 'localhost';
if (useEmulators) {
  connectAuthEmulator(auth, `http://${EMULATOR_HOST}:${EMULATOR_AUTH_PORT}`, {
    disableWarnings: true,
  });
  connectFirestoreEmulator(db, EMULATOR_HOST, EMULATOR_FIRESTORE_PORT);
}

export async function initializeFirebaseAnalytics(): Promise<Analytics | null> {
  if (useEmulators) return null;
  if (analyticsInstance) return analyticsInstance;
  if (analyticsInitPromise) return analyticsInitPromise;

  analyticsInitPromise = (async () => {
    if (typeof window === 'undefined') return null;
    if (!firebaseConfig.measurementId) return null;

    const supported = await isAnalyticsSupported().catch(() => false);
    if (!supported) return null;

    const analytics = getAnalytics(app);
    setAnalyticsCollectionEnabled(analytics, true);
    analyticsInstance = analytics;
    return analytics;
  })();

  return analyticsInitPromise;
}

export async function logFirebaseAnalyticsEvent(
  eventName: string,
  params?: Record<string, string | number | boolean | null | undefined>
): Promise<void> {
  const analytics = await initializeFirebaseAnalytics();
  if (!analytics) return;
  logEvent(analytics, eventName, params);
}

export async function setFirebaseAnalyticsUserId(userId: string | null): Promise<void> {
  const analytics = await initializeFirebaseAnalytics();
  if (!analytics) return;
  setAnalyticsUserId(analytics, userId);
}

type FirebaseConnectionMode = 'firebase' | 'emulator';

export interface FirebaseRuntimeState {
  emulatorsRequested: boolean;
  authMode: FirebaseConnectionMode;
  firestoreMode: FirebaseConnectionMode;
  initialized: boolean;
  usingDemoConfig: boolean;
}

// Mode describes the configured endpoints, not their current availability.
// An unavailable emulator never changes the SDK endpoint to a cloud service.
export function getFirebaseRuntimeState(): FirebaseRuntimeState {
  const mode: FirebaseConnectionMode = useEmulators ? 'emulator' : 'firebase';
  return {
    emulatorsRequested: useEmulators,
    authMode: mode,
    firestoreMode: mode,
    initialized: true,
    usingDemoConfig: usesDemoFirebaseConfig,
  };
}

export async function prepareFirebaseRuntimeForWeb(): Promise<FirebaseRuntimeState> {
  return getFirebaseRuntimeState();
}

export async function setOfflineModeEnabled(enabled: boolean): Promise<void> {
  writeStoredOfflineMode(enabled);

  if (enabled) {
    await disableNetwork(db);
    return;
  }

  await enableNetwork(db);
}

export function getOfflineModeEnabled(): boolean {
  return readStoredOfflineMode();
}

if (readStoredOfflineMode()) {
  void disableNetwork(db).catch(() => {
    // Network can fail to disable if Firestore has not fully initialized yet.
  });
}
