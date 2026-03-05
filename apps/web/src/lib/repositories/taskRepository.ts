import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit as limitQuery,
  onSnapshot,
  orderBy,
  query,
  type Firestore,
  type Query,
  type QueryConstraint,
  type Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  CreateTaskInput,
  Task,
  TaskDifficulty,
  TaskStatus,
  TimeBlock,
} from '@shared/types/task.types';
import { taskConverter } from '@shared/firestore/converters';
import { DIFFICULTY_XP } from '@shared/constants/gamification';
import { db } from '../firebase';

export interface TaskQueryOptions {
  status?: TaskStatus | TaskStatus[];
  difficulty?: TaskDifficulty | TaskDifficulty[];
  scheduledBlock?: TimeBlock | null;
  orderByCreatedAt?: 'asc' | 'desc';
  limit?: number;
}

export interface TaskSnapshotMetadata {
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export interface TaskSubscribeOptions {
  includeMetadataChanges?: boolean;
  onError?: (error: Error) => void;
}

type TaskUpdates = Partial<Omit<Task, 'id' | 'userId' | 'createdAt'>>;

export class TaskRepository {
  constructor(private readonly firestore: Firestore) {}

  private tasksCollection(userId: string) {
    return collection(this.firestore, 'users', userId, 'tasks').withConverter(taskConverter);
  }

  private taskDoc(userId: string, taskId: string) {
    return doc(this.firestore, 'users', userId, 'tasks', taskId).withConverter(taskConverter);
  }

  private withLimit(constraints: QueryConstraint[], limit?: number): QueryConstraint[] {
    if (typeof limit === 'number' && limit > 0) {
      constraints.push(limitQuery(limit));
    }
    return constraints;
  }

  buildQuery(userId: string, options: TaskQueryOptions = {}): Query<Task> {
    const constraints: QueryConstraint[] = [];

    if (options.status) {
      if (Array.isArray(options.status)) {
        const statuses = options.status.slice(0, 10);
        if (statuses.length > 0) {
          constraints.push(where('status', 'in', statuses));
        }
      } else {
        constraints.push(where('status', '==', options.status));
      }
    }

    if (options.difficulty) {
      if (Array.isArray(options.difficulty)) {
        const difficulties = options.difficulty.slice(0, 10);
        if (difficulties.length > 0) {
          constraints.push(where('difficulty', 'in', difficulties));
        }
      } else {
        constraints.push(where('difficulty', '==', options.difficulty));
      }
    }

    if (options.scheduledBlock !== undefined) {
      constraints.push(where('scheduledBlock', '==', options.scheduledBlock));
    }

    constraints.push(orderBy('createdAt', options.orderByCreatedAt ?? 'desc'));
    this.withLimit(constraints, options.limit);

    return query(this.tasksCollection(userId), ...constraints);
  }

  buildTodayQuery(userId: string, limit = 50): Query<Task> {
    return this.buildQuery(userId, {
      status: ['today', 'in-progress'],
      orderByCreatedAt: 'desc',
      limit,
    });
  }

  buildBacklogQuery(userId: string, limit = 100): Query<Task> {
    return this.buildQuery(userId, {
      status: 'backlog',
      orderByCreatedAt: 'desc',
      limit,
    });
  }

  async create(userId: string, input: CreateTaskInput): Promise<Task> {
    const now = Timestamp.now();
    const taskData = {
      userId,
      title: input.title,
      description: input.description || '',
      status: 'backlog' as const,
      difficulty: input.difficulty,
      xpReward: DIFFICULTY_XP[input.difficulty],
      estimateMinutes: input.estimateMinutes || 30,
      dueDate: null,
      scheduledBlock: input.scheduledBlock || null,
      tags: input.tags || [],
      category: input.category || null,
      priority: input.priority || 3,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
      source: 'manual' as const,
    };

    const docRef = await addDoc(this.tasksCollection(userId), taskData as Omit<Task, 'id'>);
    return { id: docRef.id, ...taskData };
  }

  async createMany(userId: string, inputs: CreateTaskInput[]): Promise<Task[]> {
    if (inputs.length === 0) return [];

    const batch = writeBatch(this.firestore);
    const now = Timestamp.now();
    const created: Task[] = [];

    for (const input of inputs) {
      const docRef = doc(this.tasksCollection(userId));
      const task: Task = {
        id: docRef.id,
        userId,
        title: input.title,
        description: input.description || '',
        status: 'backlog',
        difficulty: input.difficulty,
        xpReward: DIFFICULTY_XP[input.difficulty],
        estimateMinutes: input.estimateMinutes || 30,
        dueDate: null,
        scheduledBlock: input.scheduledBlock || null,
        tags: input.tags || [],
        category: input.category || null,
        priority: input.priority || 3,
        createdAt: now,
        updatedAt: now,
        completedAt: null,
        source: 'manual',
      };

      batch.set(docRef, task);
      created.push(task);
    }

    await batch.commit();
    return created;
  }

  async getById(userId: string, taskId: string): Promise<Task | null> {
    const snapshot = await getDoc(this.taskDoc(userId, taskId));
    return snapshot.exists() ? snapshot.data() : null;
  }

  async list(userId: string, options: TaskQueryOptions = {}): Promise<Task[]> {
    const snapshot = await getDocs(this.buildQuery(userId, options));
    return snapshot.docs.map((d) => d.data());
  }

  async update(userId: string, taskId: string, updates: TaskUpdates): Promise<void> {
    await updateDoc(this.taskDoc(userId, taskId), {
      ...updates,
      updatedAt: Timestamp.now(),
    } as TaskUpdates);
  }

  async updateMany(
    userId: string,
    updates: Array<{ taskId: string; updates: TaskUpdates }>
  ): Promise<void> {
    if (updates.length === 0) return;

    const batch = writeBatch(this.firestore);
    const updatedAt = Timestamp.now();

    for (const item of updates) {
      batch.update(this.taskDoc(userId, item.taskId), {
        ...item.updates,
        updatedAt,
      });
    }

    await batch.commit();
  }

  async moveManyToStatus(userId: string, taskIds: string[], status: TaskStatus): Promise<void> {
    if (taskIds.length === 0) return;

    const updatedAt = Timestamp.now();
    const batch = writeBatch(this.firestore);

    for (const taskId of taskIds) {
      batch.update(this.taskDoc(userId, taskId), {
        status,
        updatedAt,
      });
    }

    await batch.commit();
  }

  async delete(userId: string, taskId: string): Promise<void> {
    await deleteDoc(this.taskDoc(userId, taskId));
  }

  async deleteMany(userId: string, taskIds: string[]): Promise<void> {
    if (taskIds.length === 0) return;

    const batch = writeBatch(this.firestore);
    for (const taskId of taskIds) {
      batch.delete(this.taskDoc(userId, taskId));
    }
    await batch.commit();
  }

  subscribe(
    userId: string,
    callback: (tasks: Task[], metadata: TaskSnapshotMetadata) => void,
    options: TaskQueryOptions = {},
    subscribeOptions: TaskSubscribeOptions = {}
  ): Unsubscribe {
    return onSnapshot(
      this.buildQuery(userId, options),
      {
        includeMetadataChanges: subscribeOptions.includeMetadataChanges ?? false,
      },
      (snapshot) => {
        const metadata = {
          fromCache: snapshot.metadata.fromCache,
          hasPendingWrites: snapshot.metadata.hasPendingWrites,
        };
        callback(
          snapshot.docs.map((d) => d.data()),
          metadata
        );
      },
      (error) => {
        subscribeOptions.onError?.(error);
      }
    );
  }
}

export const taskRepository = new TaskRepository(db);
