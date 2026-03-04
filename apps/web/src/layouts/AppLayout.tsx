import React, { useState, useCallback, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { CreateTaskModal } from '@/components/CreateTaskModal';
import { LevelUpOverlay } from '@/components/LevelUpOverlay';
import { useAuthStore } from '@/stores/authStore';
import { useTaskStore } from '@/stores/taskStore';
import { useGamificationStore } from '@/stores/gamificationStore';
import { subscribeToTasks } from '@/lib/repositories/taskRepository';
import { getUserProfile } from '@/lib/user-profile';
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

  // Subscribe to real-time task updates
  useEffect(() => {
    if (!user) return;

    const unsubscribe = subscribeToTasks(user.uid, (tasks) => {
      setTasks(tasks);
    });

    // Load gamification stats from profile
    getUserProfile(user.uid).then((profile) => {
      if (profile) {
        setStats({
          level: profile.level || 1,
          totalXP: profile.totalXP || 0,
          currentXP: profile.currentXP || 0,
          streakDays: profile.streakDays || 0,
          longestStreak: profile.longestStreak || 0,
        });
      }
    });

    return () => unsubscribe();
  }, [user, setTasks, setStats]);

  const handleCreateTask = useCallback(
    async (input: CreateTaskInput) => {
      if (!user) return;
      await addTask(user.uid, input);
    },
    [user, addTask]
  );

  return (
    <div className="bg-solo-bg bg-grid-pattern min-h-screen">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <Topbar sidebarCollapsed={sidebarCollapsed} onCreateTask={() => setShowCreateModal(true)} />

      {/* Main content — child route renders here */}
      <main
        className="min-h-screen pt-14 transition-all duration-300"
        style={{ marginLeft: sidebarCollapsed ? 72 : 260 }}
      >
        <div className="p-6">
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
