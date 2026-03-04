import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  orderBy,
  onSnapshot,
  Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { Task, CreateTaskInput } from '@shared/types/task.types';
import { DIFFICULTY_XP } from '@shared/constants/gamification';

function getTasksRef(userId: string) {
  return collection(db, 'users', userId, 'tasks');
}

export async function createTask(userId: string, input: CreateTaskInput): Promise<Task> {
  const tasksRef = getTasksRef(userId);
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

  const docRef = await addDoc(tasksRef, taskData);
  return { id: docRef.id, ...taskData };
}

export async function updateTask(
  userId: string,
  taskId: string,
  updates: Partial<Task>
): Promise<void> {
  const taskRef = doc(db, 'users', userId, 'tasks', taskId);
  await updateDoc(taskRef, {
    ...updates,
    updatedAt: Timestamp.now(),
  });
}

export async function deleteTask(userId: string, taskId: string): Promise<void> {
  const taskRef = doc(db, 'users', userId, 'tasks', taskId);
  await deleteDoc(taskRef);
}

export async function getAllTasks(userId: string): Promise<Task[]> {
  const tasksRef = getTasksRef(userId);
  const q = query(tasksRef, orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Task);
}

export function subscribeToTasks(userId: string, callback: (tasks: Task[]) => void): Unsubscribe {
  const tasksRef = getTasksRef(userId);
  const q = query(tasksRef, orderBy('createdAt', 'desc'));
  return onSnapshot(q, (snapshot) => {
    const tasks = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Task);
    callback(tasks);
  });
}
