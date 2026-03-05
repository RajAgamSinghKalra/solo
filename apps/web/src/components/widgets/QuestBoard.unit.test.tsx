import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Task } from '@shared/types/task.types';
import { useAuthStore } from '@/stores/authStore';
import { useGamificationStore } from '@/stores/gamificationStore';
import { useTaskStore } from '@/stores/taskStore';
import { renderWithProviders } from '@/test/renderWithProviders';
import { QuestBoard } from './QuestBoard';

vi.mock('@/stores/authStore', () => ({
  useAuthStore: vi.fn(),
}));

vi.mock('@/stores/taskStore', () => ({
  useTaskStore: vi.fn(),
}));

vi.mock('@/stores/gamificationStore', () => ({
  useGamificationStore: vi.fn(),
}));

vi.mock('./TaskCard', () => ({
  TaskCard: ({
    task,
    onComplete,
  }: {
    task: Task;
    onComplete: (taskId: string) => Promise<void>;
  }) => (
    <div data-testid={`task-card-${task.id}`}>
      <span>{task.title}</span>
      <button type="button" onClick={() => void onComplete(task.id)}>
        Complete {task.id}
      </button>
    </div>
  ),
}));

const NOW = new Date('2026-03-05T10:00:00.000Z');

function createTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    userId: 'user-1',
    title: 'Default Task',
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

describe('QuestBoard', () => {
  const completeTask = vi.fn();
  const updateTaskStatus = vi.fn();
  const removeTask = vi.fn();
  const awardXP = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useAuthStore).mockReturnValue({
      user: { uid: 'user-1' } as never,
    } as never);

    vi.mocked(useTaskStore).mockReturnValue({
      tasks: [],
      completeTask,
      updateTaskStatus,
      removeTask,
    } as never);

    vi.mocked(useGamificationStore).mockReturnValue({
      awardXP,
    } as never);
  });

  describe('rendering', () => {
    it('should render empty state when no quests', () => {
      renderWithProviders(<QuestBoard />);

      expect(screen.getByText('Quest Board')).toBeInTheDocument();
      expect(screen.getByText('0 quests')).toBeInTheDocument();
      expect(screen.getByText(/No quests for today/i)).toBeInTheDocument();
    });

    it('should render quest list', () => {
      vi.mocked(useTaskStore).mockReturnValue({
        tasks: [
          createTask({ id: 'today-1', title: 'Today Task', status: 'today' }),
          createTask({ id: 'backlog-1', title: 'Backlog Task', status: 'backlog' }),
        ],
        completeTask,
        updateTaskStatus,
        removeTask,
      } as never);

      renderWithProviders(<QuestBoard />);

      expect(screen.getByText('2 quests')).toBeInTheDocument();
      expect(screen.getByTestId('task-card-today-1')).toBeInTheDocument();
      expect(screen.getByTestId('task-card-backlog-1')).toBeInTheDocument();
    });
  });

  describe('interactions', () => {
    it('should call onComplete when quest checked', async () => {
      completeTask.mockResolvedValue(55);
      awardXP.mockResolvedValue(undefined);

      vi.mocked(useTaskStore).mockReturnValue({
        tasks: [createTask({ id: 'today-1', status: 'today', xpReward: 55 })],
        completeTask,
        updateTaskStatus,
        removeTask,
      } as never);

      renderWithProviders(<QuestBoard />);
      await userEvent.click(screen.getByRole('button', { name: /Complete today-1/i }));

      await waitFor(() => {
        expect(completeTask).toHaveBeenCalledWith('user-1', 'today-1');
      });
      expect(awardXP).toHaveBeenCalledWith('user-1', 55);
    });
  });
});
