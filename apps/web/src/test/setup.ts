import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// UI tests don't need live Firebase instances.
vi.mock('@/lib/firebase', () => ({
  app: {},
  auth: {},
  db: {},
  prepareFirebaseRuntimeForWeb: vi.fn().mockResolvedValue({
    emulatorsRequested: false,
    authMode: 'firebase',
    firestoreMode: 'firebase',
    initialized: true,
    usingDemoConfig: false,
  }),
  getFirebaseRuntimeState: vi.fn().mockReturnValue({
    emulatorsRequested: false,
    authMode: 'firebase',
    firestoreMode: 'firebase',
    initialized: true,
    usingDemoConfig: false,
  }),
  initializeFirebaseAnalytics: vi.fn().mockResolvedValue(null),
  logFirebaseAnalyticsEvent: vi.fn().mockResolvedValue(undefined),
  setFirebaseAnalyticsUserId: vi.fn().mockResolvedValue(undefined),
  getFirebaseAnalytics: vi.fn().mockReturnValue(null),
  setOfflineModeEnabled: vi.fn().mockResolvedValue(undefined),
  getOfflineModeEnabled: vi.fn().mockReturnValue(false),
  isFirestorePersistenceEnabled: false,
}));

afterEach(() => {
  cleanup();
});
