import { renderHook } from '@testing-library/react';
import type { Task } from '@shared/types/task.types';
import { useQuestSections } from './useQuestSections';

const NOW = new Date('2026-03-05T10:00:00.000Z');

function createTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    userId: 'user-1',
    title: 'Test task',
    description: '',
    status: 'today',
    difficulty: 'D',
    xpReward: 20,
    estimateMinutes: 30,
    dueDate: null,
    scheduledBlock: null,
    tags: [],
    category: null,
    priority: 3,
    createdAt: NOW,
    updatedAt: NOW,
    completedAt: null,
    source: 'manual',
    ...overrides,
  };
}

describe('useQuestSections', () => {
  it('returns all sections and always renders the Today section', () => {
    const { result } = renderHook(() => useQuestSections([]));

    const today = result.current.find((section) => section.status === 'today');
    const backlog = result.current.find((section) => section.status === 'backlog');

    expect(result.current).toHaveLength(4);
    expect(today?.shouldRender).toBe(true);
    expect(today?.tasks).toHaveLength(0);
    expect(backlog?.shouldRender).toBe(false);
  });

  it('groups tasks by status and toggles visibility based on task count', () => {
    const tasks = [
      createTask({ id: 'today-1', status: 'today' }),
      createTask({ id: 'progress-1', status: 'in-progress' }),
      createTask({ id: 'backlog-1', status: 'backlog' }),
      createTask({ id: 'completed-1', status: 'completed' }),
      createTask({ id: 'completed-2', status: 'completed' }),
    ];

    const { result } = renderHook(() => useQuestSections(tasks));

    expect(result.current.find((section) => section.status === 'today')?.tasks).toHaveLength(1);
    expect(result.current.find((section) => section.status === 'in-progress')?.tasks).toHaveLength(
      1
    );
    expect(result.current.find((section) => section.status === 'backlog')?.tasks).toHaveLength(1);
    expect(result.current.find((section) => section.status === 'completed')?.tasks).toHaveLength(2);
    expect(result.current.every((section) => section.shouldRender)).toBe(true);
  });
});
