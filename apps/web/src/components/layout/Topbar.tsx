import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Bell, Flame, Plus, RefreshCcw, Wifi, WifiOff, Zap } from 'lucide-react';
import { useGamificationStore } from '@/stores/gamificationStore';
import { useTaskStore } from '@/stores/taskStore';
import { useSyncStore } from '@/stores/syncStore';
import { Button } from '@ui/components/Button';

interface TopbarProps {
  sidebarCollapsed: boolean;
  onCreateTask: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ sidebarCollapsed, onCreateTask }) => {
  const { level, totalXP, streakDays, xpGainAnimation, showLevelUp } = useGamificationStore();
  const { tasks } = useTaskStore();
  const { status, listenerCount } = useSyncStore();

  const completedToday = tasks.filter((t) => t.status === 'completed').length;
  const totalToday = tasks.filter(
    (t) => t.status === 'today' || t.status === 'in-progress' || t.status === 'completed'
  ).length;

  const syncBadge = {
    idle: {
      label: 'IDLE',
      className: 'text-text-muted border-border-subtle/70 bg-bg-elevated/55',
      icon: Wifi,
    },
    connecting: {
      label: 'CONNECT',
      className: 'text-accent-secondary border-accent-secondary/30 bg-accent-secondary/12',
      icon: RefreshCcw,
    },
    syncing: {
      label: 'SYNCING',
      className: 'text-accent-secondary border-accent-secondary/40 bg-accent-secondary/15',
      icon: RefreshCcw,
    },
    synced: {
      label: 'LIVE',
      className: 'text-state-success border-state-success/35 bg-state-success/12',
      icon: Wifi,
    },
    offline: {
      label: 'OFFLINE',
      className: 'text-state-warning border-state-warning/35 bg-state-warning/12',
      icon: WifiOff,
    },
    error: {
      label: 'ERROR',
      className: 'text-state-error border-state-error/35 bg-state-error/12',
      icon: AlertTriangle,
    },
  }[status];

  const SyncIcon = syncBadge.icon;

  return (
    <header
      className="border-border-subtle/70 bg-bg-surface/80 fixed right-0 top-0 z-30 flex h-16 items-center justify-between border-b px-4 backdrop-blur-xl transition-all duration-300 sm:px-6"
      style={{ left: sidebarCollapsed ? 72 : 260 }}
    >
      <div className="flex items-center gap-6">
        <div>
          <p className="text-text-dim font-mono text-[11px] uppercase tracking-[0.13em]">
            {new Date().toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}
          </p>
          <p className="font-display text-gradient text-lg leading-none tracking-[0.08em]">
            Daily Command Center
          </p>
        </div>

        <div className="hidden items-center gap-3 text-xs md:flex">
          <div className="border-border-subtle/70 bg-bg-elevated/70 text-text-secondary inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-mono">
            LVL {level}
          </div>
          <div className="text-accent-secondary inline-flex items-center gap-1.5 font-mono">
            <Zap size={13} />
            {totalXP.toLocaleString()} XP
          </div>
          <div className="text-state-warning inline-flex items-center gap-1.5 font-mono">
            <Flame size={13} />
            {streakDays}D
          </div>
          {totalToday > 0 && (
            <div className="text-text-muted font-mono">
              {completedToday}/{totalToday} completed
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <AnimatePresence>
          {xpGainAnimation > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="text-state-success border-state-success/35 bg-state-success/12 rounded-lg border px-2 py-1 text-xs font-semibold"
            >
              +{xpGainAnimation} XP
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showLevelUp && (
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              className="from-accent-primary/30 to-accent-secondary/25 border-border-strong/80 text-text-primary rounded-lg border bg-gradient-to-r px-2 py-1 text-xs font-semibold"
            >
              LEVEL {level}
            </motion.div>
          )}
        </AnimatePresence>

        <div
          title={`Active listeners: ${listenerCount}`}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[10px] ${syncBadge.className}`}
        >
          <SyncIcon
            size={12}
            className={status === 'syncing' || status === 'connecting' ? 'animate-spin' : ''}
          />
          {syncBadge.label}
        </div>

        <button className="text-text-dim hover:border-border-strong/80 hover:bg-bg-elevated/70 hover:text-text-secondary rounded-lg border border-transparent p-2 transition-colors">
          <Bell size={17} />
        </button>

        <Button variant="primary" size="sm" onClick={onCreateTask}>
          <Plus size={15} />
          New Quest
        </Button>
      </div>
    </header>
  );
};
