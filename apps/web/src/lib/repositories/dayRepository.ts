import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit as limitQuery,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  type Firestore,
  type Query,
  type QueryConstraint,
  type Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { DayPlan } from '@shared/types/dayplan.types';
import { dayPlanConverter } from '@shared/firestore/converters';
import { db } from '../firebase';

export interface DayPlanQueryOptions {
  fromDate?: DayPlan['date'];
  toDate?: DayPlan['date'];
  aiGenerated?: boolean;
  orderByDate?: 'asc' | 'desc';
  limit?: number;
}

export type CreateDayPlanInput = Omit<DayPlan, 'userId' | 'createdAt' | 'updatedAt'>;
type DayPlanUpdates = Partial<Omit<DayPlan, 'id' | 'userId' | 'createdAt'>>;

export class DayRepository {
  constructor(private readonly firestore: Firestore) {}

  private daysCollection(userId: string) {
    return collection(this.firestore, 'users', userId, 'days').withConverter(dayPlanConverter);
  }

  private dayDoc(userId: string, dayId: string) {
    return doc(this.firestore, 'users', userId, 'days', dayId).withConverter(dayPlanConverter);
  }

  private withLimit(constraints: QueryConstraint[], limit?: number): QueryConstraint[] {
    if (typeof limit === 'number' && limit > 0) {
      constraints.push(limitQuery(limit));
    }
    return constraints;
  }

  buildQuery(userId: string, options: DayPlanQueryOptions = {}): Query<DayPlan> {
    const constraints: QueryConstraint[] = [];

    if (options.fromDate !== undefined) {
      constraints.push(where('date', '>=', options.fromDate));
    }
    if (options.toDate !== undefined) {
      constraints.push(where('date', '<=', options.toDate));
    }
    if (typeof options.aiGenerated === 'boolean') {
      constraints.push(where('aiGenerated', '==', options.aiGenerated));
    }

    constraints.push(orderBy('date', options.orderByDate ?? 'desc'));
    this.withLimit(constraints, options.limit);

    return query(this.daysCollection(userId), ...constraints);
  }

  async create(userId: string, input: CreateDayPlanInput): Promise<DayPlan> {
    const now = Timestamp.now();
    const dayPlan: DayPlan = {
      ...input,
      userId,
      createdAt: now,
      updatedAt: now,
    };

    await setDoc(this.dayDoc(userId, input.id), dayPlan);
    return dayPlan;
  }

  async createMany(userId: string, inputs: CreateDayPlanInput[]): Promise<DayPlan[]> {
    if (inputs.length === 0) return [];

    const now = Timestamp.now();
    const batch = writeBatch(this.firestore);
    const created: DayPlan[] = [];

    for (const input of inputs) {
      const dayPlan: DayPlan = {
        ...input,
        userId,
        createdAt: now,
        updatedAt: now,
      };
      batch.set(this.dayDoc(userId, input.id), dayPlan);
      created.push(dayPlan);
    }

    await batch.commit();
    return created;
  }

  async getById(userId: string, dayId: string): Promise<DayPlan | null> {
    const snapshot = await getDoc(this.dayDoc(userId, dayId));
    return snapshot.exists() ? snapshot.data() : null;
  }

  async list(userId: string, options: DayPlanQueryOptions = {}): Promise<DayPlan[]> {
    const snapshot = await getDocs(this.buildQuery(userId, options));
    return snapshot.docs.map((d) => d.data());
  }

  async update(userId: string, dayId: string, updates: DayPlanUpdates): Promise<void> {
    await updateDoc(this.dayDoc(userId, dayId), {
      ...updates,
      updatedAt: Timestamp.now(),
    } as DayPlanUpdates);
  }

  async upsert(userId: string, dayId: string, input: DayPlanUpdates): Promise<void> {
    await setDoc(
      this.dayDoc(userId, dayId),
      {
        ...input,
        id: dayId,
        userId,
        updatedAt: Timestamp.now(),
      } as Partial<DayPlan>,
      { merge: true }
    );
  }

  async delete(userId: string, dayId: string): Promise<void> {
    await deleteDoc(this.dayDoc(userId, dayId));
  }

  async deleteMany(userId: string, dayIds: string[]): Promise<void> {
    if (dayIds.length === 0) return;

    const batch = writeBatch(this.firestore);
    for (const dayId of dayIds) {
      batch.delete(this.dayDoc(userId, dayId));
    }
    await batch.commit();
  }

  subscribe(
    userId: string,
    callback: (plans: DayPlan[]) => void,
    options: DayPlanQueryOptions = {}
  ): Unsubscribe {
    return onSnapshot(this.buildQuery(userId, options), (snapshot) => {
      callback(snapshot.docs.map((d) => d.data()));
    });
  }
}

export const dayRepository = new DayRepository(db);
