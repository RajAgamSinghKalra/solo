import React from 'react';
import { motion } from 'framer-motion';
import { BarChart3, TrendingUp, Flame, Zap, Target, Trophy } from 'lucide-react';
import { useGamificationStore } from '@/stores/gamificationStore';
import { useTaskStore } from '@/stores/taskStore';
import { Card, CardHeader, CardTitle, CardContent } from '@ui/components/Card';
import { ProgressBar } from '@ui/components/ProgressBar';

export const StatsWidget: React.FC = () => {
  const { level, currentXP, xpNeeded, totalXP, streakDays, longestStreak } = useGamificationStore();
  const { tasks } = useTaskStore();

  const completed = tasks.filter((t) => t.status === 'completed').length;
  const total = tasks.length;

  const stats = [
    {
      icon: TrendingUp,
      label: 'Level',
      value: level,
      color: 'text-neon-purple',
      bgColor: 'bg-neon-purple/10',
    },
    {
      icon: Zap,
      label: 'Total XP',
      value: totalXP.toLocaleString(),
      color: 'text-neon-blue',
      bgColor: 'bg-neon-blue/10',
    },
    {
      icon: Flame,
      label: 'Streak',
      value: `${streakDays}d`,
      color: 'text-neon-amber',
      bgColor: 'bg-neon-amber/10',
    },
    {
      icon: Target,
      label: 'Completed',
      value: completed,
      color: 'text-neon-green',
      bgColor: 'bg-neon-green/10',
    },
  ];

  return (
    <Card glow className="flex h-full flex-col">
      <CardHeader>
        <div className="flex items-center gap-2">
          <BarChart3 size={16} className="text-neon-green" />
          <CardTitle>Player Stats</CardTitle>
        </div>
        <div className="flex items-center gap-1">
          <Trophy size={12} className="text-neon-amber" />
          <span className="font-mono text-xs text-gray-500">Best: {longestStreak}d</span>
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-4">
        {/* XP Progress */}
        <div>
          <ProgressBar
            current={currentXP}
            max={xpNeeded}
            label={`Level ${level} Progress`}
            variant="xp"
          />
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-2">
          {stats.map((stat) => (
            <motion.div
              key={stat.label}
              whileHover={{ scale: 1.02 }}
              className={`${stat.bgColor} rounded-lg border border-white/5 p-3`}
            >
              <div className="mb-1 flex items-center gap-2">
                <stat.icon size={14} className={stat.color} />
                <span className="text-[10px] uppercase tracking-wider text-gray-500">
                  {stat.label}
                </span>
              </div>
              <p className={`font-mono text-xl font-bold ${stat.color}`}>{stat.value}</p>
            </motion.div>
          ))}
        </div>

        {/* Completion rate */}
        {total > 0 && (
          <div className="border-solo-border/30 border-t pt-2">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-gray-500">Completion Rate</span>
              <span className="font-mono text-gray-400">
                {Math.round((completed / total) * 100)}%
              </span>
            </div>
            <ProgressBar
              current={completed}
              max={total}
              showValues={false}
              variant="health"
              animated={false}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
};
