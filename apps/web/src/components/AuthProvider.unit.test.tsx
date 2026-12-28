import React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/stores/authStore';
import { AuthProvider } from './AuthProvider';

const mocks = vi.hoisted(() => ({
  onAuthChange: vi.fn(),
  getUserProfile: vi.fn(),
}));
vi.mock('@/lib/auth', () => ({
  initializeAuthBridge: vi.fn(),
  onAuthChange: mocks.onAuthChange,
}));
vi.mock('@/lib/user-profile', () => ({ getUserProfile: mocks.getUserProfile }));
vi.mock('@/lib/observability', () => ({
  captureException: vi.fn(),
  setObservabilityUser: vi.fn(),
  trackAnalyticsEvent: vi.fn(),
  trackPageView: vi.fn(),
}));

describe('account transitions', () => {
  beforeEach(() => {
    useAuthStore.getState().reset();
    vi.clearAllMocks();
  });

  it('does not install a previous account profile after a later sign-in', async () => {
    let observer!: (user: unknown) => void;
    mocks.onAuthChange.mockImplementation((callback) => {
      observer = callback;
      return vi.fn();
    });
    let resolveOld!: (profile: unknown) => void;
    mocks.getUserProfile.mockImplementation((uid: string) =>
      uid === 'old'
        ? new Promise((resolve) => {
            resolveOld = resolve;
          })
        : Promise.resolve({ uid: 'new', displayName: 'New user' })
    );
    render(
      <MemoryRouter>
        <AuthProvider />
      </MemoryRouter>
    );
    await act(async () => {
      observer({ uid: 'old', providerData: [] });
      observer({ uid: 'new', providerData: [] });
    });
    await waitFor(() => expect(useAuthStore.getState().profile?.uid).toBe('new'));
    await act(async () => resolveOld({ uid: 'old', displayName: 'Old user' }));
    expect(useAuthStore.getState().user?.uid).toBe('new');
    expect(useAuthStore.getState().profile?.uid).toBe('new');
  });

  it('clears the previous profile immediately on sign-out', async () => {
    let observer!: (user: unknown) => void;
    mocks.onAuthChange.mockImplementation((callback) => {
      observer = callback;
      return vi.fn();
    });
    mocks.getUserProfile.mockResolvedValue({ uid: 'old', displayName: 'Old user' });
    render(
      <MemoryRouter>
        <AuthProvider />
      </MemoryRouter>
    );
    await act(async () => observer({ uid: 'old', providerData: [] }));
    expect(useAuthStore.getState().profile?.uid).toBe('old');
    await act(async () => observer(null));
    expect(useAuthStore.getState().profile).toBeNull();
  });
});
