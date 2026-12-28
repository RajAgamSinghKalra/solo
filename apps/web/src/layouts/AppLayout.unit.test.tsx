import React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/stores/authStore';
import { useTaskStore } from '@/stores/taskStore';
import { useGamificationStore } from '@/stores/gamificationStore';
import { AppLayout } from './AppLayout';

const mocks = vi.hoisted(() => ({
  subscribe: vi.fn(),
  getProfile: vi.fn(),
  setOffline: vi.fn(),
}));
vi.mock('@/lib/sync/syncEngine', () => ({ syncEngine: { startTaskSync: mocks.subscribe } }));
vi.mock('@/lib/user-profile', () => ({ getUserProfile: mocks.getProfile }));
vi.mock('@/lib/firebase', () => ({ setOfflineModeEnabled: mocks.setOffline }));
vi.mock('@/components/layout/Sidebar', () => ({ Sidebar: () => null }));
vi.mock('@/components/layout/Topbar', () => ({ Topbar: () => null }));
vi.mock('@/components/CreateTaskModal', () => ({ CreateTaskModal: () => null }));
vi.mock('@/components/LevelUpOverlay', () => ({ LevelUpOverlay: () => null }));
vi.mock('@/lib/repositories/taskRepository', () => ({ taskRepository: {} }));
vi.mock('@/lib/repositories/userRepository', () => ({ updateGamificationStats: vi.fn() }));

describe('AppLayout account isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({ user: { uid: 'first' } as never });
    useTaskStore.setState({ tasks: [] });
    mocks.subscribe.mockReturnValue(vi.fn());
    mocks.setOffline.mockResolvedValue(undefined);
  });

  it('discards late profile and task callbacks after an account switch', async () => {
    let finishFirst!: (value: unknown) => void;
    let firstSnapshot!: (tasks: unknown[]) => void;
    mocks.getProfile.mockImplementation((uid: string) =>
      uid === 'first'
        ? new Promise((resolve) => {
            finishFirst = resolve;
          })
        : Promise.resolve({
            level: 1,
            totalXP: 0,
            currentXP: 0,
            streakDays: 0,
            longestStreak: 0,
            offlineModeEnabled: false,
          })
    );
    mocks.subscribe.mockImplementation((uid, callback) => {
      if (uid === 'first') firstSnapshot = callback;
      return vi.fn();
    });
    render(
      <MemoryRouter>
        <AppLayout />
      </MemoryRouter>
    );
    await act(async () => useAuthStore.setState({ user: { uid: 'second' } as never }));
    await waitFor(() => expect(mocks.subscribe).toHaveBeenCalledTimes(2));
    await act(async () => {
      firstSnapshot([{ id: 'private-old-task', userId: 'first' }]);
      finishFirst({ totalXP: 2000, offlineModeEnabled: true });
    });
    expect(useTaskStore.getState().tasks).toEqual([]);
    expect(useGamificationStore.getState().totalXP).toBe(0);
    expect(mocks.setOffline).not.toHaveBeenCalledWith(true);
  });
});
