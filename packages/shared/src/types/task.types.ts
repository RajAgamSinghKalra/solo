export type TaskStatus = 'backlog' | 'today' | 'in-progress' | 'completed' | 'archived';
export type TaskDifficulty = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
export type TimeBlock = 'morning' | 'afternoon' | 'evening';
export type TaskSource = 'manual' | 'ai' | 'import';

export interface Task {
  id: string;
  userId: string;
  title: string;
  description: string;
  status: TaskStatus;
  difficulty: TaskDifficulty;
  xpReward: number;
  estimateMinutes: number;
  dueDate: unknown | null; // Firestore Timestamp
  scheduledBlock: TimeBlock | null;
  tags: string[];
  category: string | null;
  priority: number;
  createdAt: unknown;
  updatedAt: unknown;
  completedAt: unknown | null;
  source: TaskSource;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  difficulty: TaskDifficulty;
  estimateMinutes?: number;
  scheduledBlock?: TimeBlock | null;
  tags?: string[];
  category?: string | null;
  priority?: number;
}
