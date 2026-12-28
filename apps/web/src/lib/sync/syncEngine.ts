import type { Task } from '@shared/types/task.types';
import { taskRepository, type TaskQueryOptions } from '@/lib/repositories/taskRepository';
import { useSyncStore } from '@/stores/syncStore';
import { listenerManager } from './listenerManager';

const OPTIMIZED_TASK_SYNC_OPTIONS: TaskQueryOptions = {
  status: ['today', 'in-progress', 'backlog', 'completed'],
  orderByCreatedAt: 'desc',
  limit: 250,
};

let networkListenersBound = false;

function bindNetworkListeners(): void {
  if (networkListenersBound) return;
  networkListenersBound = true;

  window.addEventListener('offline', () => {
    if (listenerManager.getActiveCount() > 0) useSyncStore.getState().setStatus('offline');
  });

  window.addEventListener('online', () => {
    if (listenerManager.getActiveCount() === 0) return;
    const state = useSyncStore.getState();
    if (state.pendingWrites) {
      state.setStatus('syncing');
      return;
    }
    state.setStatus('connecting');
  });
}

export class SyncEngine {
  constructor() {
    if (typeof window !== 'undefined') {
      bindNetworkListeners();
    }
  }

  startTaskSync(userId: string, onTasks: (tasks: Task[]) => void): () => void {
    const store = useSyncStore.getState();
    const hasNetwork = typeof navigator === 'undefined' ? true : navigator.onLine;
    store.setStatus(hasNetwork ? 'connecting' : 'offline');
    store.setError(null);

    const listenerKey = `tasks:${userId}:active`;

    const stop = listenerManager.subscribe(
      listenerKey,
      (emit, emitError) =>
        taskRepository.subscribe(
          userId,
          (tasks, metadata) => {
            emit({
              tasks,
              metadata,
            });
          },
          OPTIMIZED_TASK_SYNC_OPTIONS,
          {
            includeMetadataChanges: true,
            onError: emitError,
          }
        ),
      (payload: { tasks: Task[]; metadata: { fromCache: boolean; hasPendingWrites: boolean } }) => {
        onTasks(payload.tasks);
        useSyncStore.getState().setSnapshotMetadata(payload.metadata);
      },
      (error) => {
        const state = useSyncStore.getState();
        state.setListenerCount(listenerManager.getActiveCount());
        state.setError(error.message);
      }
    );

    useSyncStore.getState().setListenerCount(listenerManager.getActiveCount());

    return () => {
      stop();
      const state = useSyncStore.getState();
      state.setListenerCount(listenerManager.getActiveCount());
      if (listenerManager.getActiveCount() === 0) {
        state.setStatus('idle');
      }
    };
  }
}

export const syncEngine = new SyncEngine();
