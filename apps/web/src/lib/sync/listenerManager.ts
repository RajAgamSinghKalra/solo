import type { Unsubscribe } from 'firebase/firestore';

type ListenerFactory<T> = (
  emit: (value: T) => void,
  emitError: (error: Error) => void
) => Unsubscribe;

type DataCallback<T> = (value: T) => void;
type ErrorCallback = (error: Error) => void;

interface ListenerEntry<T> {
  unsubscribe: Unsubscribe;
  callbacks: Set<DataCallback<T>>;
  errorCallbacks: Set<ErrorCallback>;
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
      existing.callbacks.add(onData);
      if (onError) existing.errorCallbacks.add(onError);
      return () => this.unsubscribe(key, onData, onError);
    }

    const callbacks = new Set<DataCallback<T>>([onData]);
    const errorCallbacks = new Set<ErrorCallback>();
    if (onError) errorCallbacks.add(onError);

    const unsubscribe = factory(
      (payload) => {
        for (const callback of callbacks) callback(payload);
      },
      (error) => {
        for (const callback of errorCallbacks) callback(error);
      }
    );

    this.listeners.set(key, {
      unsubscribe,
      callbacks,
      errorCallbacks,
    } as ListenerEntry<unknown>);

    return () => this.unsubscribe(key, onData, onError);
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

  private unsubscribe<T>(key: string, onData: DataCallback<T>, onError?: ErrorCallback): void {
    const entry = this.listeners.get(key) as ListenerEntry<T> | undefined;
    if (!entry) return;

    entry.callbacks.delete(onData);
    if (onError) entry.errorCallbacks.delete(onError);

    if (entry.callbacks.size === 0) {
      entry.unsubscribe();
      this.listeners.delete(key);
    }
  }
}

export const listenerManager = new ListenerManager();
