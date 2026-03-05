import { create } from 'zustand';

export type SyncStatus = 'idle' | 'connecting' | 'syncing' | 'synced' | 'offline' | 'error';

interface SyncState {
  status: SyncStatus;
  listenerCount: number;
  fromCache: boolean;
  pendingWrites: boolean;
  lastSyncedAt: number | null;
  offlineModeEnabled: boolean;
  error: string | null;

  setStatus: (status: SyncStatus) => void;
  setListenerCount: (listenerCount: number) => void;
  setSnapshotMetadata: (metadata: { fromCache: boolean; hasPendingWrites: boolean }) => void;
  setOfflineModeEnabled: (enabled: boolean) => void;
  setError: (message: string | null) => void;
  reset: () => void;
}

function deriveStatus(
  input: { fromCache: boolean; hasPendingWrites: boolean },
  hasNetwork: boolean
): SyncStatus {
  if (!hasNetwork) return 'offline';
  if (input.hasPendingWrites) return 'syncing';
  if (input.fromCache) return 'syncing';
  return 'synced';
}

export const useSyncStore = create<SyncState>((set, get) => ({
  status: 'idle',
  listenerCount: 0,
  fromCache: false,
  pendingWrites: false,
  lastSyncedAt: null,
  offlineModeEnabled: false,
  error: null,

  setStatus: (status) => set({ status }),

  setListenerCount: (listenerCount) => set({ listenerCount }),

  setSnapshotMetadata: (metadata) =>
    set({
      fromCache: metadata.fromCache,
      pendingWrites: metadata.hasPendingWrites,
      status: deriveStatus(metadata, typeof navigator === 'undefined' ? true : navigator.onLine),
      lastSyncedAt:
        metadata.hasPendingWrites || metadata.fromCache ? get().lastSyncedAt : Date.now(),
      error: null,
    }),

  setOfflineModeEnabled: (enabled) => set({ offlineModeEnabled: enabled }),

  setError: (message) =>
    set({
      status: message ? 'error' : get().status,
      error: message,
    }),

  reset: () =>
    set({
      status: 'idle',
      listenerCount: 0,
      fromCache: false,
      pendingWrites: false,
      lastSyncedAt: null,
      error: null,
    }),
}));
