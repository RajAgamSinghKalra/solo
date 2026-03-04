import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Flame, Zap, Bell } from 'lucide-react';
import { useGamificationStore } from '@/stores/gamificationStore';
import { useTaskStore } from '@/stores/taskStore';
import { Button } from '@ui/components/Button';

interface TopbarProps {
  sidebarCollapsed: boolean;
  onCreateTask: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ sidebarCollapsed, onCreateTask }) => {
  const { level, totalXP, streakDays, xpGainAnimation, showLevelUp } = useGamificationStore();
  const { tasks } = useTaskStore();

  const completedToday = tasks.filter((t) => t.status === 'completed').length;
  const totalToday = tasks.filter(
    (t) => t.status === 'today' || t.status === 'in-progress' || t.status === 'completed'
  ).length;

  return (
    <header
      className="bg-solo-surface/80 border-solo-border/30 fixed right-0 top-0 z-30 flex h-14 items-center justify-between border-b px-6 backdrop-blur-xl transition-all duration-300"
      style={{ left: sidebarCollapsed ? 72 : 260 }}
    >
      {/* Left: Date & Stats */}
      <div className="flex items-center gap-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-gray-500">
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
          </p>
        </div>

        {/* Quick stats */}
        <div className="flex items-center gap-4 text-xs">
          {streakDays > 0 && (
            <div className="text-neon-amber flex items-center gap-1.5">
              <Flame size={14} />
              <span className="font-mono font-medium">{streakDays}d</span>
            </div>
          )}
          <div className="text-neon-blue flex items-center gap-1.5">
            <Zap size={14} />
            <span className="font-mono font-medium">{totalXP} XP</span>
          </div>
          {totalToday > 0 && (
            <div className="flex items-center gap-1.5 text-gray-400">
              <span className="font-mono">
                {completedToday}/{totalToday} quests
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-3">
        {/* XP gain animation */}
        <AnimatePresence>
          {xpGainAnimation > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="text-neon-green text-sm font-bold"
            >
              +{xpGainAnimation} XP
            </motion.div>
          )}
        </AnimatePresence>

        {/* Level-up notification */}
        <AnimatePresence>
          {showLevelUp && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="bg-neon-purple/20 border-neon-purple/40 text-neon-purple animate-glow-pulse rounded-lg border px-3 py-1.5 text-xs font-bold"
            >
              🎉 LEVEL {level}!
            </motion.div>
          )}
        </AnimatePresence>

        <button className="relative rounded-lg p-2 text-gray-500 transition-colors hover:bg-white/5 hover:text-gray-300">
          <Bell size={18} />
        </button>

        <Button variant="primary" size="sm" onClick={onCreateTask}>
          <Plus size={16} />
          New Quest
        </Button>
      </div>
    </header>
  );
};
