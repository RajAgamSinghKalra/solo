import { describe, expect, it, vi } from 'vitest';
import { ListenerManager } from './listenerManager';

describe('ListenerManager', () => {
  it('keeps a shared listener active until every subscription is removed', () => {
    const manager = new ListenerManager();
    const onData = vi.fn();
    let emit: ((value: string) => void) | undefined;
    const factory = vi.fn((next: (value: string) => void) => {
      emit = next;
      return vi.fn();
    });

    const unsubscribeFirst = manager.subscribe('tasks', factory, onData);
    const unsubscribeSecond = manager.subscribe('tasks', factory, onData);

    expect(factory).toHaveBeenCalledTimes(1);
    emit?.('initial');
    expect(onData).toHaveBeenCalledTimes(2);

    unsubscribeFirst();
    emit?.('still subscribed');
    expect(onData).toHaveBeenCalledTimes(3);
    expect(manager.getActiveCount()).toBe(1);

    unsubscribeSecond();
    expect(manager.getActiveCount()).toBe(0);
  });

  it('routes errors only to active subscriptions with error callbacks', () => {
    const manager = new ListenerManager();
    const onError = vi.fn();
    let emitError: ((error: Error) => void) | undefined;
    const factory = (emit: (value: string) => void, error: (error: Error) => void) => {
      emitError = error;
      return vi.fn();
    };

    const unsubscribeFirst = manager.subscribe('tasks', factory, vi.fn(), onError);
    const unsubscribeSecond = manager.subscribe('tasks', factory, vi.fn(), onError);
    unsubscribeFirst();
    emitError?.(new Error('offline'));

    expect(onError).toHaveBeenCalledTimes(1);
    unsubscribeSecond();
  });
});
