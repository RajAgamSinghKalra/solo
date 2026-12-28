import type { Task } from '@shared/types/task.types';
import { taskRepository } from '@/lib/repositories/taskRepository';
import { useTaskStore } from './taskStore';
import { useAuthStore } from './authStore';

vi.mock('@/lib/repositories/taskRepository', () => ({
  taskRepository: {
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

const NOW = new Date('2026-03-05T12:30:00.000Z');

function buildTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    userId: 'user-1',
    title: 'Sample task',
    description: '',
    status: 'backlog',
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

describe('useTaskStore', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: { uid: 'user-1' } as never, isAuthenticated: true });
    useTaskStore.setState({
      tasks: [],
      loading: false,
      filter: 'all',
    });
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    vi.mocked(taskRepository.create).mockReset();
    vi.mocked(taskRepository.update).mockReset();
    vi.mocked(taskRepository.delete).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('adds a new task via repository create', async () => {
    const createdTask = buildTask({ id: 'task-created', title: 'Created task' });
    vi.mocked(taskRepository.create).mockResolvedValue(createdTask);

    await useTaskStore.getState().addTask('user-1', {
      title: 'Created task',
      difficulty: 'D',
    });

    expect(taskRepository.create).toHaveBeenCalledWith('user-1', {
      title: 'Created task',
      difficulty: 'D',
    });
    expect(useTaskStore.getState().tasks[0].id).toBe('task-created');
  });

  it('completes task, persists status update, and returns awarded XP', async () => {
    useTaskStore.setState({
      tasks: [buildTask({ id: 'task-1', xpReward: 55, difficulty: 'B' })],
    });
    vi.mocked(taskRepository.update).mockResolvedValue(undefined);

    const xpEarned = await useTaskStore.getState().completeTask('user-1', 'task-1');

    expect(xpEarned).toBe(55);
    expect(taskRepository.update).toHaveBeenCalledWith(
      'user-1',
      'task-1',
      expect.objectContaining({
        status: 'completed',
      })
    );

    const [updatedTask] = useTaskStore.getState().tasks;
    expect(updatedTask.status).toBe('completed');
    expect(updatedTask.completedAt).toEqual(NOW);
  });

  it('returns zero XP when completing a missing or already-completed task', async () => {
    useTaskStore.setState({
      tasks: [buildTask({ id: 'done-task', status: 'completed', completedAt: NOW })],
    });

    const missingXP = await useTaskStore.getState().completeTask('user-1', 'missing');
    const alreadyCompletedXP = await useTaskStore.getState().completeTask('user-1', 'done-task');

    expect(missingXP).toBe(0);
    expect(alreadyCompletedXP).toBe(0);
    expect(taskRepository.update).not.toHaveBeenCalled();
  });

  it('filters and derives task subsets from state', () => {
    useTaskStore.setState({
      tasks: [
        buildTask({ id: 'backlog', status: 'backlog' }),
        buildTask({ id: 'today', status: 'today' }),
        buildTask({ id: 'active', status: 'in-progress' }),
      ],
      filter: 'today',
    });

    expect(
      useTaskStore
        .getState()
        .getFilteredTasks()
        .map((task) => task.id)
    ).toEqual(['today']);
    expect(
      useTaskStore
        .getState()
        .getTasksByStatus('today')
        .map((task) => task.id)
    ).toEqual(['today']);
    expect(
      useTaskStore
        .getState()
        .getTodayTasks()
        .map((task) => task.id)
    ).toEqual(['today', 'active']);
  });

  it('updates and removes tasks through repository-backed actions', async () => {
    useTaskStore.setState({
      tasks: [buildTask({ id: 'task-1', status: 'backlog' }), buildTask({ id: 'task-2' })],
    });
    vi.mocked(taskRepository.update).mockResolvedValue(undefined);
    vi.mocked(taskRepository.delete).mockResolvedValue(undefined);

    await useTaskStore.getState().updateTaskStatus('user-1', 'task-1', 'today');
    await useTaskStore.getState().removeTask('user-1', 'task-2');

    expect(taskRepository.update).toHaveBeenCalledWith('user-1', 'task-1', {
      status: 'today',
    });
    expect(taskRepository.delete).toHaveBeenCalledWith('user-1', 'task-2');
    expect(useTaskStore.getState().tasks.map((task) => task.id)).toEqual(['task-1']);
    expect(useTaskStore.getState().tasks[0].status).toBe('today');
  });

  it('supports direct state setters for loading, filter, and tasks', () => {
    const seeded = [buildTask({ id: 'task-a' })];

    useTaskStore.getState().setLoading(true);
    useTaskStore.getState().setFilter('backlog');
    useTaskStore.getState().setTasks(seeded);

    const state = useTaskStore.getState();
    expect(state.loading).toBe(true);
    expect(state.filter).toBe('backlog');
    expect(state.tasks).toEqual(seeded);
  });
  it('does not duplicate a task already delivered by the realtime listener', async () => {
    const task = buildTask({ id: 'from-snapshot' });
    let resolveCreate!: (task: Task) => void;
    vi.mocked(taskRepository.create).mockReturnValue(
      new Promise((resolve) => {
        resolveCreate = resolve;
      })
    );
    const pending = useTaskStore
      .getState()
      .addTask('user-1', { title: 'Sample task', difficulty: 'D' });
    useTaskStore.setState({ tasks: [task] });
    resolveCreate(task);
    await pending;
    expect(useTaskStore.getState().tasks.map((item) => item.id)).toEqual(['from-snapshot']);
  });

  it('does not insert an old user task after an account switch', async () => {
    let resolveCreate!: (task: Task) => void;
    vi.mocked(taskRepository.create).mockReturnValue(
      new Promise((resolve) => {
        resolveCreate = resolve;
      })
    );
    const pending = useTaskStore
      .getState()
      .addTask('user-1', { title: 'Old user', difficulty: 'D' });
    useAuthStore.setState({ user: { uid: 'user-2' } as never });
    useTaskStore.setState({ tasks: [] });
    resolveCreate(buildTask());
    await pending;
    expect(useTaskStore.getState().tasks).toEqual([]);
  });
});
