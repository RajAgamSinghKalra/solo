import type { Unsubscribe } from 'firebase/firestore';

type ListenerFactory<T> = (
  emit: (value: T) => void,
  emitError: (error: Error) => void
) => Unsubscribe;

type DataCallback<T> = (value: T) => void;
type ErrorCallback = (error: Error) => void;

interface ListenerEntry<T> {
  unsubscribe: Unsubscribe;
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
      return () => this.unsubscribe(key, subscription);
    }

    const subscription = { onData, onError };
    const subscriptions = new Set([subscription]);

    const unsubscribe = factory(
      (payload) => {
        for (const current of subscriptions) current.onData(payload);
      },
      (error) => {
        for (const current of subscriptions) current.onError?.(error);
      }
    );

    this.listeners.set(key, {
      unsubscribe,
      subscriptions,
    } as ListenerEntry<unknown>);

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

    entry.subscriptions.delete(subscription);

    if (entry.subscriptions.size === 0) {
      entry.unsubscribe();
      this.listeners.delete(key);
    }
  }
}

export const listenerManager = new ListenerManager();
