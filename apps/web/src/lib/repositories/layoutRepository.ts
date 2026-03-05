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
  setDoc,
  type Firestore,
  type Query,
  type QueryConstraint,
  type Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { LayoutPreset, LayoutTheme } from '@shared/types/layout.types';
import { layoutPresetConverter } from '@shared/firestore/converters';
import { db } from '../firebase';

export interface LayoutQueryOptions {
  theme?: LayoutTheme;
  isDefault?: boolean;
  orderByUpdatedAt?: 'asc' | 'desc';
  limit?: number;
}

export type CreateLayoutInput = Omit<LayoutPreset, 'id' | 'userId' | 'createdAt' | 'updatedAt'>;
type LayoutUpdates = Partial<Omit<LayoutPreset, 'id' | 'userId' | 'createdAt'>>;

export class LayoutRepository {
  constructor(private readonly firestore: Firestore) {}

  private layoutsCollection(userId: string) {
    return collection(this.firestore, 'users', userId, 'layouts').withConverter(
      layoutPresetConverter
    );
  }

  private layoutDoc(userId: string, layoutId: string) {
    return doc(this.firestore, 'users', userId, 'layouts', layoutId).withConverter(
      layoutPresetConverter
    );
  }

  private withLimit(constraints: QueryConstraint[], limit?: number): QueryConstraint[] {
    if (typeof limit === 'number' && limit > 0) {
      constraints.push(limitQuery(limit));
    }
    return constraints;
  }

  buildQuery(userId: string, options: LayoutQueryOptions = {}): Query<LayoutPreset> {
    const constraints: QueryConstraint[] = [];

    if (options.theme) {
      constraints.push(where('theme', '==', options.theme));
    }
    if (typeof options.isDefault === 'boolean') {
      constraints.push(where('isDefault', '==', options.isDefault));
    }

    constraints.push(orderBy('updatedAt', options.orderByUpdatedAt ?? 'desc'));
    this.withLimit(constraints, options.limit);

    return query(this.layoutsCollection(userId), ...constraints);
  }

  async create(userId: string, input: CreateLayoutInput): Promise<LayoutPreset> {
    const now = Timestamp.now();
    const docRef = await addDoc(this.layoutsCollection(userId), {
      ...input,
      userId,
      createdAt: now,
      updatedAt: now,
    } as Omit<LayoutPreset, 'id'>);

    return {
      id: docRef.id,
      ...input,
      userId,
      createdAt: now,
      updatedAt: now,
    };
  }

  async createMany(userId: string, inputs: CreateLayoutInput[]): Promise<LayoutPreset[]> {
    if (inputs.length === 0) return [];

    const now = Timestamp.now();
    const batch = writeBatch(this.firestore);
    const created: LayoutPreset[] = [];

    for (const input of inputs) {
      const docRef = doc(this.layoutsCollection(userId));
      const layout: LayoutPreset = {
        id: docRef.id,
        ...input,
        userId,
        createdAt: now,
        updatedAt: now,
      };
      batch.set(docRef, layout);
      created.push(layout);
    }

    await batch.commit();
    return created;
  }

  async getById(userId: string, layoutId: string): Promise<LayoutPreset | null> {
    const snapshot = await getDoc(this.layoutDoc(userId, layoutId));
    return snapshot.exists() ? snapshot.data() : null;
  }

  async list(userId: string, options: LayoutQueryOptions = {}): Promise<LayoutPreset[]> {
    const snapshot = await getDocs(this.buildQuery(userId, options));
    return snapshot.docs.map((d) => d.data());
  }

  async update(userId: string, layoutId: string, updates: LayoutUpdates): Promise<void> {
    await updateDoc(this.layoutDoc(userId, layoutId), {
      ...updates,
      updatedAt: Timestamp.now(),
    } as LayoutUpdates);
  }

  async upsert(userId: string, layoutId: string, input: LayoutUpdates): Promise<void> {
    await setDoc(
      this.layoutDoc(userId, layoutId),
      {
        ...input,
        id: layoutId,
        userId,
        updatedAt: Timestamp.now(),
      } as Partial<LayoutPreset>,
      { merge: true }
    );
  }

  async delete(userId: string, layoutId: string): Promise<void> {
    await deleteDoc(this.layoutDoc(userId, layoutId));
  }

  async deleteMany(userId: string, layoutIds: string[]): Promise<void> {
    if (layoutIds.length === 0) return;

    const batch = writeBatch(this.firestore);
    for (const layoutId of layoutIds) {
      batch.delete(this.layoutDoc(userId, layoutId));
    }
    await batch.commit();
  }

  async setDefaultLayout(userId: string, layoutId: string): Promise<void> {
    const layouts = await this.list(userId);
    const batch = writeBatch(this.firestore);
    const now = Timestamp.now();

    for (const layout of layouts) {
      if (layout.id === layoutId) {
        batch.update(this.layoutDoc(userId, layout.id), { isDefault: true, updatedAt: now });
        continue;
      }

      if (layout.isDefault) {
        batch.update(this.layoutDoc(userId, layout.id), { isDefault: false, updatedAt: now });
      }
    }

    await batch.commit();
  }

  subscribe(
    userId: string,
    callback: (layouts: LayoutPreset[]) => void,
    options: LayoutQueryOptions = {}
  ): Unsubscribe {
    return onSnapshot(this.buildQuery(userId, options), (snapshot) => {
      callback(snapshot.docs.map((d) => d.data()));
    });
  }
}

export const layoutRepository = new LayoutRepository(db);
