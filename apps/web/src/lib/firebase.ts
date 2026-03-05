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
const isBrowserRuntime = typeof window !== 'undefined';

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

export async function initializeFirebaseAnalytics(): Promise<Analytics | null> {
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

const EMULATOR_AUTH_PORT = 9099;
const EMULATOR_FIRESTORE_PORT = 8080;
const EMULATOR_HOST = 'localhost';
const EMULATOR_PROBE_TIMEOUT_MS = 900;

type FirebaseConnectionMode = 'firebase' | 'emulator';

export interface FirebaseRuntimeState {
  emulatorsRequested: boolean;
  authMode: FirebaseConnectionMode;
  firestoreMode: FirebaseConnectionMode;
  initialized: boolean;
  usingDemoConfig: boolean;
}

let authEmulatorConnected = false;
let firestoreEmulatorConnected = false;
let emulatorConnectedLogShown = false;
let emulatorFallbackLogShown = false;

let runtimeState: FirebaseRuntimeState = {
  emulatorsRequested: useEmulators,
  authMode: 'firebase',
  firestoreMode: 'firebase',
  initialized: !useEmulators,
  usingDemoConfig: usesDemoFirebaseConfig,
};

let runtimePreparationPromise: Promise<FirebaseRuntimeState> | null = null;

function getRuntimeStateSnapshot(): FirebaseRuntimeState {
  return { ...runtimeState };
}

function withAuthErrorContext(message: string, error: unknown): string {
  if (!(error instanceof Error) || !error.message) return message;
  return `${message}: ${error.message}`;
}

async function isEndpointReachable(url: string): Promise<boolean> {
  if (!isBrowserRuntime) return false;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = setTimeout(() => controller?.abort(), EMULATOR_PROBE_TIMEOUT_MS);

  try {
    await fetch(url, {
      method: 'GET',
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller?.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

function updateRuntimeState(): FirebaseRuntimeState {
  runtimeState = {
    emulatorsRequested: useEmulators,
    authMode: authEmulatorConnected ? 'emulator' : 'firebase',
    firestoreMode: firestoreEmulatorConnected ? 'emulator' : 'firebase',
    initialized: true,
    usingDemoConfig: usesDemoFirebaseConfig,
  };

  return getRuntimeStateSnapshot();
}

export function getFirebaseRuntimeState(): FirebaseRuntimeState {
  return getRuntimeStateSnapshot();
}

export async function prepareFirebaseRuntimeForWeb(): Promise<FirebaseRuntimeState> {
  if (!useEmulators) {
    return updateRuntimeState();
  }

  if (runtimeState.initialized && authEmulatorConnected && firestoreEmulatorConnected) {
    return getRuntimeStateSnapshot();
  }

  if (runtimePreparationPromise) {
    return runtimePreparationPromise;
  }

  runtimePreparationPromise = (async () => {
    if (!isBrowserRuntime) {
      return updateRuntimeState();
    }

    const authEndpoint = `http://${EMULATOR_HOST}:${EMULATOR_AUTH_PORT}/`;
    const firestoreEndpoint = `http://${EMULATOR_HOST}:${EMULATOR_FIRESTORE_PORT}/`;
    const [isAuthReachable, isFirestoreReachable] = await Promise.all([
      isEndpointReachable(authEndpoint),
      isEndpointReachable(firestoreEndpoint),
    ]);

    if (isAuthReachable && !authEmulatorConnected) {
      try {
        connectAuthEmulator(auth, `http://${EMULATOR_HOST}:${EMULATOR_AUTH_PORT}`, {
          disableWarnings: true,
        });
        authEmulatorConnected = true;
      } catch (error) {
        console.warn(
          withAuthErrorContext(
            '[Solo Console] Failed to connect Auth emulator, using Firebase auth instead',
            error
          )
        );
      }
    }

    if (isFirestoreReachable && !firestoreEmulatorConnected) {
      try {
        connectFirestoreEmulator(db, EMULATOR_HOST, EMULATOR_FIRESTORE_PORT);
        firestoreEmulatorConnected = true;
      } catch (error) {
        console.warn(
          withAuthErrorContext(
            '[Solo Console] Failed to connect Firestore emulator, using Firebase Firestore instead',
            error
          )
        );
      }
    }

    const nextState = updateRuntimeState();

    if (nextState.authMode === 'emulator' && nextState.firestoreMode === 'emulator') {
      if (!emulatorConnectedLogShown) {
        console.warn(
          '[Solo Console] Connected to Firebase emulators ' +
            `(Auth:${EMULATOR_AUTH_PORT}, Firestore:${EMULATOR_FIRESTORE_PORT})`
        );
        emulatorConnectedLogShown = true;
      }
      emulatorFallbackLogShown = false;
    } else {
      const unavailable: string[] = [];
      if (nextState.authMode !== 'emulator') unavailable.push(`Auth:${EMULATOR_AUTH_PORT}`);
      if (nextState.firestoreMode !== 'emulator')
        unavailable.push(`Firestore:${EMULATOR_FIRESTORE_PORT}`);

      if (!emulatorFallbackLogShown) {
        console.warn(
          '[Solo Console] Emulator mode requested, but ' +
            `${unavailable.join(', ')} is unavailable. Falling back to Firebase services.`
        );
        emulatorFallbackLogShown = true;
      }
      emulatorConnectedLogShown = false;
    }

    return nextState;
  })();

  try {
    return await runtimePreparationPromise;
  } finally {
    runtimePreparationPromise = null;
  }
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
