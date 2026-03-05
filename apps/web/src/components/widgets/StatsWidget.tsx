import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, ClipboardCheck, ListTodo, Target, Timer, Zap } from 'lucide-react';
import { useGamificationStore } from '@/stores/gamificationStore';
import { useTaskStore } from '@/stores/taskStore';
import { Card, CardContent, CardHeader, CardTitle } from '@ui/components/Card';

export const StatsWidget: React.FC = () => {
  const { totalXP, level, currentXP, xpNeeded } = useGamificationStore();
  const { tasks } = useTaskStore();

  const metrics = useMemo(() => {
    const completed = tasks.filter((task) => task.status === 'completed').length;
    const active = tasks.filter(
      (task) => task.status === 'today' || task.status === 'in-progress'
    ).length;
    const backlog = tasks.filter((task) => task.status === 'backlog').length;
    const averageMinutes =
      tasks.length > 0
        ? Math.round(
            tasks.reduce((sum, task) => sum + (task.estimateMinutes || 0), 0) / tasks.length
          )
        : 0;
    const completionRate = tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0;

    return {
      completed,
      active,
      backlog,
      averageMinutes,
      completionRate,
    };
  }, [tasks]);

  const statTiles = [
    {
      label: 'Completed',
      value: metrics.completed,
      icon: ClipboardCheck,
      className: 'text-state-success bg-state-success/10 border-state-success/20',
    },
    {
      label: 'Active',
      value: metrics.active,
      icon: Target,
      className: 'text-accent-secondary bg-accent-secondary/10 border-accent-secondary/20',
    },
    {
      label: 'Backlog',
      value: metrics.backlog,
      icon: ListTodo,
      className: 'text-text-muted bg-bg-elevated/70 border-border-subtle/60',
    },
    {
      label: 'Avg Minutes',
      value: metrics.averageMinutes,
      icon: Timer,
      className: 'text-state-warning bg-state-warning/10 border-state-warning/20',
    },
  ];

  return (
    <Card glow className="flex h-full min-h-[180px] flex-col">
      <CardHeader>
        <div className="flex items-center gap-2">
          <BarChart3 size={16} className="text-state-success" />
          <CardTitle>Stats Overview</CardTitle>
        </div>
        <span className="text-text-muted font-mono text-xs">
          LVL {level} // {totalXP.toLocaleString()} XP
        </span>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          {statTiles.map((tile) => (
            <motion.div
              key={tile.label}
              whileHover={{ y: -1 }}
              className={`rounded-lg border p-2.5 ${tile.className}`}
            >
              <p className="mb-1 inline-flex items-center gap-1 text-[10px] uppercase tracking-wide">
                <tile.icon size={11} />
                {tile.label}
              </p>
              <p className="font-mono text-xl font-semibold">{tile.value}</p>
            </motion.div>
          ))}
        </div>

        <div className="border-border-subtle/60 bg-bg-elevated/70 mt-auto rounded-lg border p-2.5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-text-muted">Completion Rate</span>
            <span className="text-text-primary font-mono">{metrics.completionRate}%</span>
          </div>
          <div className="bg-bg-canvas/80 relative h-2 overflow-hidden rounded-full">
            <div
              className="from-state-success to-accent-secondary absolute inset-y-0 left-0 rounded-full bg-gradient-to-r transition-[width] duration-500"
              style={{ width: `${metrics.completionRate}%` }}
            />
          </div>
          <p className="text-text-dim mt-2 inline-flex items-center gap-1 text-[11px]">
            <Zap size={11} />
            {currentXP}/{xpNeeded} XP in current level
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
