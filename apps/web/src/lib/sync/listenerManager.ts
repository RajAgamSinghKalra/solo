import type { Unsubscribe } from 'firebase/firestore';

type ListenerFactory<T> = (
  emit: (value: T) => void,
  emitError: (error: Error) => void
) => Unsubscribe;

type DataCallback<T> = (value: T) => void;
type ErrorCallback = (error: Error) => void;

interface ListenerEntry<T> {
  unsubscribe: Unsubscribe;
  hasValue: boolean;
  lastValue?: T;
  subscriptions: Set<{
    onData: DataCallback<T>;
    onError?: ErrorCallback;
  }>;
}

export class ListenerManager {
  private listeners = new Map<string, ListenerEntry<unknown>>();

  subscribe<T>(
    key: string,
    factory: ListenerFactory<T>,
    onData: DataCallback<T>,
    onError?: ErrorCallback
  ): Unsubscribe {
    const existing = this.listeners.get(key) as ListenerEntry<T> | undefined;
    if (existing) {
      const subscription = { onData, onError };
      existing.subscriptions.add(subscription);
      if (existing.hasValue) onData(existing.lastValue as T);
      return () => this.unsubscribe(key, subscription);
    }

    const subscription = { onData, onError };
    const subscriptions = new Set([subscription]);

    const entry: ListenerEntry<T> = {
      unsubscribe: () => {},
      hasValue: false,
      subscriptions,
    };
    this.listeners.set(key, entry as ListenerEntry<unknown>);

    try {
      const unsubscribe = factory(
        (payload) => {
          if (this.listeners.get(key) !== entry) return;
          entry.hasValue = true;
          entry.lastValue = payload;
          for (const current of [...subscriptions]) current.onData(payload);
        },
        (error) => {
          if (this.listeners.get(key) !== entry) return;
          // Firestore listener errors are terminal. Release the entry so a
          // later subscription can establish a fresh listener.
          this.listeners.delete(key);
          for (const current of [...subscriptions]) current.onError?.(error);
          subscriptions.clear();
          entry.unsubscribe();
        }
      );
      entry.unsubscribe = unsubscribe;
      if (this.listeners.get(key) !== entry) unsubscribe();
    } catch (error) {
      if (this.listeners.get(key) === entry) this.listeners.delete(key);
      throw error;
    }

    return () => this.unsubscribe(key, subscription);
  }

  getActiveCount(): number {
    return this.listeners.size;
  }

  clearAll(): void {
    for (const [, entry] of this.listeners) {
      entry.unsubscribe();
    }
    this.listeners.clear();
  }

  private unsubscribe<T>(
    key: string,
    subscription: { onData: DataCallback<T>; onError?: ErrorCallback }
  ): void {
    const entry = this.listeners.get(key) as ListenerEntry<T> | undefined;
    if (!entry) return;

    if (!entry.subscriptions.delete(subscription)) return;

    if (entry.subscriptions.size === 0) {
      entry.unsubscribe();
      this.listeners.delete(key);
    }
  }
}

export const listenerManager = new ListenerManager();
