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
  it('replays the latest snapshot to a subscriber that joins later', () => {
    const manager = new ListenerManager();
    let emit!: (value: string) => void;
    const factory = (next: (value: string) => void) => {
      emit = next;
      return vi.fn();
    };
    const first = vi.fn();
    const late = vi.fn();
    manager.subscribe('tasks', factory, first);
    emit('cached snapshot');
    const stop = manager.subscribe('tasks', factory, late);
    expect(late).toHaveBeenCalledWith('cached snapshot');
    stop();
  });

  it('retries after a terminal error and ignores callbacks from the failed listener', () => {
    const manager = new ListenerManager();
    let staleEmit!: (value: string) => void;
    let fail!: (error: Error) => void;
    const dispose = vi.fn();
    const oldData = vi.fn();
    const oldError = vi.fn();
    const stopOld = manager.subscribe(
      'tasks',
      (emit, error) => {
        staleEmit = emit;
        fail = error;
        return dispose;
      },
      oldData,
      oldError
    );

    fail(new Error('permission denied'));
    expect(oldError).toHaveBeenCalledOnce();
    expect(dispose).toHaveBeenCalledOnce();
    expect(manager.getActiveCount()).toBe(0);
    const newData = vi.fn();
    const disposeNew = vi.fn();
    const stopNew = manager.subscribe('tasks', () => disposeNew, newData);
    staleEmit('stale');
    stopOld();
    expect(newData).not.toHaveBeenCalled();
    expect(disposeNew).not.toHaveBeenCalled();
    stopNew();
    expect(disposeNew).toHaveBeenCalledOnce();
  });

  it('disposes a listener that reports a synchronous terminal error', () => {
    const manager = new ListenerManager();
    const dispose = vi.fn();
    const onError = vi.fn();
    manager.subscribe(
      'tasks',
      (_emit, fail) => {
        fail(new Error('failed immediately'));
        return dispose;
      },
      vi.fn(),
      onError
    );
    expect(onError).toHaveBeenCalledOnce();
    expect(dispose).toHaveBeenCalledOnce();
    expect(manager.getActiveCount()).toBe(0);
  });
});
