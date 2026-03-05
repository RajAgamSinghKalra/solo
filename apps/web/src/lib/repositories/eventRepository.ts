import {
  Timestamp,
  addDoc,
  collection,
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
  where,
  writeBatch,
} from 'firebase/firestore';
import type { Event } from '@shared/types/event.types';
import { eventConverter } from '@shared/firestore/converters';
import { db } from '../firebase';

export interface EventQueryOptions {
  type?: string | string[];
  fromTimestamp?: Event['timestamp'];
  toTimestamp?: Event['timestamp'];
  orderByTimestamp?: 'asc' | 'desc';
  limit?: number;
}

export interface CreateEventInput {
  type: string;
  data?: Record<string, unknown>;
  source?: Event['source'];
  timestamp?: Event['timestamp'];
}

export class EventRepository {
  constructor(private readonly firestore: Firestore) {}

  private eventsCollection(userId: string) {
    return collection(this.firestore, 'users', userId, 'events').withConverter(eventConverter);
  }

  private eventDoc(userId: string, eventId: string) {
    return doc(this.firestore, 'users', userId, 'events', eventId).withConverter(eventConverter);
  }

  private withLimit(constraints: QueryConstraint[], limit?: number): QueryConstraint[] {
    if (typeof limit === 'number' && limit > 0) {
      constraints.push(limitQuery(limit));
    }
    return constraints;
  }

  buildQuery(userId: string, options: EventQueryOptions = {}): Query<Event> {
    const constraints: QueryConstraint[] = [];

    if (options.type) {
      if (Array.isArray(options.type)) {
        const eventTypes = options.type.slice(0, 10);
        if (eventTypes.length > 0) {
          constraints.push(where('type', 'in', eventTypes));
        }
      } else {
        constraints.push(where('type', '==', options.type));
      }
    }

    if (options.fromTimestamp !== undefined) {
      constraints.push(where('timestamp', '>=', options.fromTimestamp));
    }
    if (options.toTimestamp !== undefined) {
      constraints.push(where('timestamp', '<=', options.toTimestamp));
    }

    constraints.push(orderBy('timestamp', options.orderByTimestamp ?? 'desc'));
    this.withLimit(constraints, options.limit);

    return query(this.eventsCollection(userId), ...constraints);
  }

  async create(userId: string, input: CreateEventInput): Promise<Event> {
    const payload = {
      userId,
      type: input.type,
      timestamp: input.timestamp ?? Timestamp.now(),
      data: input.data,
      source: input.source ?? 'system',
    };

    const docRef = await addDoc(this.eventsCollection(userId), payload as Omit<Event, 'id'>);
    return { id: docRef.id, ...payload };
  }

  async appendMany(userId: string, inputs: CreateEventInput[]): Promise<Event[]> {
    if (inputs.length === 0) return [];

    const batch = writeBatch(this.firestore);
    const created: Event[] = [];

    for (const input of inputs) {
      const docRef = doc(this.eventsCollection(userId));
      const event: Event = {
        id: docRef.id,
        userId,
        type: input.type,
        timestamp: input.timestamp ?? Timestamp.now(),
        data: input.data,
        source: input.source ?? 'system',
      };

      batch.set(docRef, event);
      created.push(event);
    }

    await batch.commit();
    return created;
  }

  async getById(userId: string, eventId: string): Promise<Event | null> {
    const snapshot = await getDoc(this.eventDoc(userId, eventId));
    return snapshot.exists() ? snapshot.data() : null;
  }

  async list(userId: string, options: EventQueryOptions = {}): Promise<Event[]> {
    const snapshot = await getDocs(this.buildQuery(userId, options));
    return snapshot.docs.map((d) => d.data());
  }

  subscribe(
    userId: string,
    callback: (events: Event[]) => void,
    options: EventQueryOptions = {}
  ): Unsubscribe {
    return onSnapshot(this.buildQuery(userId, options), (snapshot) => {
      callback(snapshot.docs.map((d) => d.data()));
    });
  }
}

export const eventRepository = new EventRepository(db);
