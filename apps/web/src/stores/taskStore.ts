import { create } from 'zustand';
import type { Task, CreateTaskInput, TaskStatus } from '@shared/types/task.types';
import { taskRepository } from '@/lib/repositories/taskRepository';
import { DIFFICULTY_XP } from '@shared/constants/gamification';
import { useAuthStore } from '@/stores/authStore';

interface TaskState {
  tasks: Task[];
  loading: boolean;
  filter: TaskStatus | 'all';

  setTasks: (tasks: Task[]) => void;
  setLoading: (loading: boolean) => void;
  setFilter: (filter: TaskStatus | 'all') => void;

  addTask: (userId: string, input: CreateTaskInput) => Promise<void>;
  completeTask: (userId: string, taskId: string) => Promise<number>;
  updateTaskStatus: (userId: string, taskId: string, status: TaskStatus) => Promise<void>;
  removeTask: (userId: string, taskId: string) => Promise<void>;

  getFilteredTasks: () => Task[];
  getTasksByStatus: (status: TaskStatus) => Task[];
  getTodayTasks: () => Task[];
}

export const useTaskStore = create<TaskState>((set, get) => ({
  tasks: [],
  loading: false,
  filter: 'all',

  setTasks: (tasks) => set({ tasks }),
  setLoading: (loading) => set({ loading }),
  setFilter: (filter) => set({ filter }),

  addTask: async (userId, input) => {
    const newTask = await taskRepository.create(userId, input);
    if (useAuthStore.getState().user?.uid !== userId) return;
    set((state) => ({
      tasks: state.tasks.some((task) => task.id === newTask.id)
        ? state.tasks
        : [newTask, ...state.tasks],
    }));
  },

  completeTask: async (userId, taskId) => {
    const task = get().tasks.find((t) => t.id === taskId && t.userId === userId);
    if (!task) return 0;
    if (task.status === 'completed') return 0;

    const xpEarned = task.xpReward || DIFFICULTY_XP[task.difficulty];
    const completedAt = new Date();

    await taskRepository.update(userId, taskId, {
      status: 'completed',
      completedAt,
    } as Partial<Task>);

    if (useAuthStore.getState().user?.uid !== userId) return 0;
    set((state) => ({
      tasks: state.tasks.map((t) =>
        t.id === taskId && t.userId === userId
          ? { ...t, status: 'completed' as const, completedAt }
          : t
      ),
    }));

    return xpEarned;
  },

  updateTaskStatus: async (userId, taskId, status) => {
    const updatedAt = new Date();
    await taskRepository.update(userId, taskId, { status } as Partial<Task>);

    if (useAuthStore.getState().user?.uid !== userId) return;
    set((state) => ({
      tasks: state.tasks.map((t) =>
        t.id === taskId && t.userId === userId ? { ...t, status, updatedAt } : t
      ),
    }));
  },

  removeTask: async (userId, taskId) => {
    await taskRepository.delete(userId, taskId);
    if (useAuthStore.getState().user?.uid !== userId) return;
    set((state) => ({
      tasks: state.tasks.filter((t) => t.id !== taskId || t.userId !== userId),
    }));
  },

  getFilteredTasks: () => {
    const { tasks, filter } = get();
    if (filter === 'all') return tasks;
    return tasks.filter((t) => t.status === filter);
  },

  getTasksByStatus: (status) => {
    return get().tasks.filter((t) => t.status === status);
  },

  getTodayTasks: () => {
    return get().tasks.filter((t) => t.status === 'today' || t.status === 'in-progress');
  },
}));
