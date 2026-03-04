import { create } from 'zustand';
import type { Task, CreateTaskInput, TaskStatus } from '@shared/types/task.types';
import {
  createTask as createTaskRepo,
  updateTask as updateTaskRepo,
  deleteTask as deleteTaskRepo,
} from '@/lib/repositories/taskRepository';
import { Timestamp } from 'firebase/firestore';
import { DIFFICULTY_XP } from '@shared/constants/gamification';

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
    const newTask = await createTaskRepo(userId, input);
    set((state) => ({ tasks: [newTask, ...state.tasks] }));
  },

  completeTask: async (userId, taskId) => {
    const task = get().tasks.find((t) => t.id === taskId);
    if (!task) return 0;

    const xpEarned = task.xpReward || DIFFICULTY_XP[task.difficulty];
    await updateTaskRepo(userId, taskId, {
      status: 'completed',
      completedAt: Timestamp.now(),
    } as Partial<Task>);

    set((state) => ({
      tasks: state.tasks.map((t) =>
        t.id === taskId ? { ...t, status: 'completed' as const, completedAt: Timestamp.now() } : t
      ),
    }));

    return xpEarned;
  },

  updateTaskStatus: async (userId, taskId, status) => {
    await updateTaskRepo(userId, taskId, { status } as Partial<Task>);
    set((state) => ({
      tasks: state.tasks.map((t) =>
        t.id === taskId ? { ...t, status, updatedAt: Timestamp.now() } : t
      ),
    }));
  },

  removeTask: async (userId, taskId) => {
    await deleteTaskRepo(userId, taskId);
    set((state) => ({
      tasks: state.tasks.filter((t) => t.id !== taskId),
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
