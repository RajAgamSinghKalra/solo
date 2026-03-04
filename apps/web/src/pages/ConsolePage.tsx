import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Responsive, WidthProvider } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { motion, AnimatePresence } from 'framer-motion';

import { AppShell } from '@/components/layout/AppShell';
import { QuestBoard } from '@/components/widgets/QuestBoard';
import { DayPlanWidget } from '@/components/widgets/DayPlanWidget';
import { StatsWidget } from '@/components/widgets/StatsWidget';
import { AiConsoleWidget } from '@/components/widgets/AiConsoleWidget';
import { CreateTaskModal } from '@/components/CreateTaskModal';
import { useTaskStore } from '@/stores/taskStore';
import { useAuthStore } from '@/stores/authStore';
import { useLayoutStore } from '@/stores/layoutStore';
import { useGamificationStore } from '@/stores/gamificationStore';
import { subscribeToTasks } from '@/lib/repositories/taskRepository';
import { getUserProfile } from '@/lib/user-profile';
import type { CreateTaskInput } from '@shared/types/task.types';

const ResponsiveGridLayout = WidthProvider(Responsive);

const widgetComponents: Record<string, React.FC> = {
  'quest-board': QuestBoard,
  'day-plan': DayPlanWidget,
  stats: StatsWidget,
  'ai-console': AiConsoleWidget,
};

export const ConsolePage: React.FC = () => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const { user } = useAuthStore();
  const { setTasks } = useTaskStore();
  const { addTask } = useTaskStore();
  const { widgets, updateWidgetPosition } = useLayoutStore();
  const { setStats } = useGamificationStore();

  // Load initial data
  useEffect(() => {
    if (!user) return;

    // Subscribe to real-time task updates
    const unsubscribe = subscribeToTasks(user.uid, (tasks) => {
      setTasks(tasks);
    });

    // Load user profile for gamification stats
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
      setInitialized(true);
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

  // Build layout from widget configs
  const layouts = useMemo(() => {
    const enabledWidgets = widgets.filter((w) => w.enabled);
    const lg = enabledWidgets.map((w) => ({
      i: w.id,
      x: w.position.x,
      y: w.position.y,
      w: w.position.w,
      h: w.position.h,
      minW: 3,
      minH: 2,
    }));

    // Responsive breakpoints
    const md = enabledWidgets.map((w) => ({
      i: w.id,
      x: w.position.x % 8,
      y: w.position.y,
      w: Math.min(w.position.w, 8),
      h: w.position.h,
      minW: 3,
      minH: 2,
    }));

    const sm = enabledWidgets.map((w, idx) => ({
      i: w.id,
      x: 0,
      y: idx * 4,
      w: 6,
      h: w.position.h,
      minW: 3,
      minH: 2,
    }));

    return { lg, md, sm };
  }, [widgets]);

  const handleLayoutChange = useCallback(
    (layout: any[]) => {
      layout.forEach((item: any) => {
        updateWidgetPosition(item.i, {
          x: item.x,
          y: item.y,
          w: item.w,
          h: item.h,
        });
      });
    },
    [updateWidgetPosition]
  );

  const enabledWidgets = widgets.filter((w) => w.enabled);

  if (!initialized) {
    return (
      <div className="bg-solo-bg bg-grid-pattern flex min-h-screen items-center justify-center">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="space-y-4 text-center"
        >
          <div className="from-neon-purple to-neon-blue animate-glow-pulse mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-white border-t-transparent" />
          </div>
          <p className="font-mono text-xs text-gray-600">LOADING CONSOLE...</p>
        </motion.div>
      </div>
    );
  }

  return (
    <AppShell onCreateTask={() => setShowCreateModal(true)}>
      <ResponsiveGridLayout
        className="layout"
        layouts={layouts}
        breakpoints={{ lg: 1200, md: 900, sm: 600 }}
        cols={{ lg: 12, md: 8, sm: 6 }}
        rowHeight={80}
        margin={[16, 16]}
        onLayoutChange={handleLayoutChange}
        isDraggable
        isResizable
        draggableHandle=".widget-drag-handle"
      >
        {enabledWidgets.map((widget) => {
          const Component = widgetComponents[widget.type];
          if (!Component) return null;

          return (
            <div key={widget.id} className="widget-container">
              <Component />
            </div>
          );
        })}
      </ResponsiveGridLayout>

      {/* Level-up overlay */}
      <LevelUpOverlay />

      <CreateTaskModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateTask}
      />
    </AppShell>
  );
};

// Level-up celebration overlay
const LevelUpOverlay: React.FC = () => {
  const { showLevelUp, level, dismissLevelUp } = useGamificationStore();

  useEffect(() => {
    if (showLevelUp) {
      const timer = setTimeout(dismissLevelUp, 4000);
      return () => clearTimeout(timer);
    }
  }, [showLevelUp, dismissLevelUp]);

  return (
    <AnimatePresence>
      {showLevelUp && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={dismissLevelUp}
          className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/50 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.5, opacity: 0 }}
            transition={{ type: 'spring', damping: 15 }}
            className="text-center"
          >
            <motion.div
              animate={{ rotate: [0, 360] }}
              transition={{ duration: 2, ease: 'linear', repeat: Infinity }}
              className="border-neon-purple/50 shadow-glow-lg mx-auto mb-6 flex h-32 w-32 items-center justify-center rounded-full border-4"
            >
              <span className="font-display text-gradient text-5xl font-bold">{level}</span>
            </motion.div>

            <motion.h2
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="font-display mb-2 text-2xl font-bold text-white"
            >
              LEVEL UP!
            </motion.h2>

            <motion.p
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="text-sm text-gray-400"
            >
              You've reached Level {level}. Keep going, Hunter!
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
