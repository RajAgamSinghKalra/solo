import React, { useState, useCallback, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { CreateTaskModal } from '@/components/CreateTaskModal';
import { LevelUpOverlay } from '@/components/LevelUpOverlay';
import { useAuthStore } from '@/stores/authStore';
import { useTaskStore } from '@/stores/taskStore';
import { useGamificationStore } from '@/stores/gamificationStore';
import { useSyncStore } from '@/stores/syncStore';
import { syncEngine } from '@/lib/sync/syncEngine';
import { getUserProfile } from '@/lib/user-profile';
import { setOfflineModeEnabled as setOfflineMode } from '@/lib/firebase';
import type { CreateTaskInput } from '@shared/types/task.types';

/**
 * Main application layout with sidebar, topbar, and content area.
 * Renders child routes via <Outlet />.
 */
export const AppLayout: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const { user } = useAuthStore();
  const { setTasks, addTask } = useTaskStore();
  const { setStats } = useGamificationStore();
  const { setOfflineModeEnabled: setOfflineModeInStore } = useSyncStore();

  useEffect(() => {
    setTasks([]);
    useGamificationStore.getState().reset();
    useSyncStore.getState().reset();
    if (!user) return;

    let active = true;
    const unsubscribe = syncEngine.startTaskSync(user.uid, (tasks) => {
      if (active) setTasks(tasks);
    });

    getUserProfile(user.uid)
      .then((profile) => {
        if (active && profile) {
          setStats({
            level: profile.level || 1,
            totalXP: profile.totalXP || 0,
            currentXP: profile.currentXP || 0,
            streakDays: profile.streakDays || 0,
            longestStreak: profile.longestStreak || 0,
          });

          setOfflineModeInStore(profile.offlineModeEnabled);
          void setOfflineMode(profile.offlineModeEnabled);
        }
      })
      .catch(() => {
        // AuthProvider records profile errors; retain the reset defaults here.
      });

    return () => {
      active = false;
      unsubscribe();
      setTasks([]);
      useGamificationStore.getState().reset();
      useSyncStore.getState().reset();
    };
  }, [user, setTasks, setStats, setOfflineModeInStore]);

  const handleCreateTask = useCallback(
    async (input: CreateTaskInput) => {
      if (!user) return;
      await addTask(user.uid, input);
    },
    [user, addTask]
  );

  return (
    <div className="bg-grid-pattern bg-hud-noise relative min-h-screen">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_70%_at_14%_0%,rgba(34,211,238,0.08),transparent_55%),radial-gradient(70%_55%_at_84%_0%,rgba(249,115,22,0.1),transparent_58%)]" />
      <div className="scanline-overlay pointer-events-none absolute inset-0 opacity-35" />

      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <Topbar sidebarCollapsed={sidebarCollapsed} onCreateTask={() => setShowCreateModal(true)} />

      <main
        className="relative z-10 min-h-screen pt-16 transition-all duration-300"
        style={{ marginLeft: sidebarCollapsed ? 72 : 260 }}
      >
        <div className="mx-auto max-w-[1800px] px-4 py-5 sm:px-6 lg:px-8">
          <Outlet />
        </div>
      </main>

      <LevelUpOverlay />

      <CreateTaskModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateTask}
      />
    </div>
  );
};
