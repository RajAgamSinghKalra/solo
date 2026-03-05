import type { Task } from '@shared/types/task.types';
import { taskRepository } from '@/lib/repositories/taskRepository';
import { useSyncStore } from '@/stores/syncStore';
import { listenerManager } from './listenerManager';
import { syncEngine } from './syncEngine';

vi.mock('@/lib/repositories/taskRepository', () => ({
  taskRepository: {
    subscribe: vi.fn(),
  },
}));

const NOW = new Date('2026-03-05T12:00:00.000Z');

function createTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    userId: 'user-1',
    title: 'Sync task',
    description: '',
    status: 'today',
    difficulty: 'D',
    xpReward: 20,
    estimateMinutes: 30,
    dueDate: null,
    scheduledBlock: null,
    tags: [],
    category: null,
    priority: 3,
    createdAt: NOW,
    updatedAt: NOW,
    completedAt: null,
    source: 'manual',
    ...overrides,
  };
}

describe('syncEngine', () => {
  beforeEach(() => {
    listenerManager.clearAll();
    useSyncStore.getState().reset();
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
    vi.mocked(taskRepository.subscribe).mockReset();
  });

  it('propagates task snapshots and updates sync metadata state', () => {
    const onTasks = vi.fn();
    const unsubscribeFromRepository = vi.fn();

    let emitSnapshot:
      | ((tasks: Task[], metadata: { fromCache: boolean; hasPendingWrites: boolean }) => void)
      | undefined;

    vi.mocked(taskRepository.subscribe).mockImplementation((_userId, callback) => {
      emitSnapshot = callback;
      return unsubscribeFromRepository;
    });

    const stop = syncEngine.startTaskSync('user-1', onTasks);
    expect(useSyncStore.getState().status).toBe('connecting');
    expect(useSyncStore.getState().listenerCount).toBe(1);

    emitSnapshot?.([createTask({ id: 'task-a' })], { fromCache: false, hasPendingWrites: false });

    expect(onTasks).toHaveBeenCalledTimes(1);
    expect(onTasks).toHaveBeenCalledWith([expect.objectContaining({ id: 'task-a' })]);
    expect(useSyncStore.getState().status).toBe('synced');
    expect(useSyncStore.getState().pendingWrites).toBe(false);

    stop();
    expect(unsubscribeFromRepository).toHaveBeenCalledTimes(1);
    expect(useSyncStore.getState().listenerCount).toBe(0);
    expect(useSyncStore.getState().status).toBe('idle');
  });

  it('captures repository errors and transitions to error state', () => {
    const onTasks = vi.fn();

    vi.mocked(taskRepository.subscribe).mockImplementation(
      (_userId, _callback, _options, subscribeOptions) => {
        subscribeOptions?.onError?.(new Error('listener failed'));
        return vi.fn();
      }
    );

    const stop = syncEngine.startTaskSync('user-1', onTasks);
    expect(useSyncStore.getState().status).toBe('error');
    expect(useSyncStore.getState().error).toBe('listener failed');

    stop();
  });
});
