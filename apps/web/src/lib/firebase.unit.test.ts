import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.unmock('@/lib/firebase');
const mocks = vi.hoisted(() => ({ auth: vi.fn(), firestore: vi.fn(), analytics: vi.fn() }));
vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/auth', () => ({ getAuth: () => ({}), connectAuthEmulator: mocks.auth }));
vi.mock('firebase/firestore', () => ({
  getFirestore: () => ({}),
  initializeFirestore: () => ({}),
  persistentLocalCache: () => ({}),
  connectFirestoreEmulator: mocks.firestore,
  disableNetwork: vi.fn(),
  enableNetwork: vi.fn(),
}));
vi.mock('firebase/analytics', () => ({
  getAnalytics: mocks.analytics,
  isSupported: async () => true,
  logEvent: vi.fn(),
  setUserId: vi.fn(),
  setAnalyticsCollectionEnabled: vi.fn(),
}));

describe('Firebase emulator isolation', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv('VITE_USE_EMULATORS', 'true');
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'real-looking-project');
    vi.stubEnv('VITE_FIREBASE_MEASUREMENT_ID', 'G-EXAMPLE');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('binds both SDKs to localhost immediately without probing or cloud analytics', async () => {
    const firebase = await import('./firebase');
    expect(mocks.auth).toHaveBeenCalledWith(
      expect.anything(),
      'http://localhost:9099',
      expect.anything()
    );
    expect(mocks.firestore).toHaveBeenCalledWith(expect.anything(), 'localhost', 8080);
    expect((await firebase.prepareFirebaseRuntimeForWeb()).firestoreMode).toBe('emulator');
    expect(await firebase.initializeFirebaseAnalytics()).toBeNull();
    expect(mocks.analytics).not.toHaveBeenCalled();
  });

  it('fails module initialization if the emulator connection cannot be configured', async () => {
    mocks.firestore.mockImplementationOnce(() => {
      throw new Error('configuration failed');
    });
    await expect(import('./firebase')).rejects.toThrow('configuration failed');
  });
});
