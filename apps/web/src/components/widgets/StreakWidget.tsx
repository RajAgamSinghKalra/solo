import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Shield, TimerReset } from 'lucide-react';
import { streakMultiplier } from '@shared/constants/gamification';
import { useGamificationStore } from '@/stores/gamificationStore';
import { Card, CardContent, CardHeader, CardTitle } from '@ui/components/Card';
import { ProgressBar } from '@ui/components/ProgressBar';

const STREAK_MILESTONES = [3, 7, 14, 30];
const LAST_STREAK_MILESTONE = STREAK_MILESTONES[STREAK_MILESTONES.length - 1] ?? 30;

function getNextMilestone(streakDays: number): number {
  return STREAK_MILESTONES.find((milestone) => milestone > streakDays) ?? LAST_STREAK_MILESTONE;
}

export const StreakWidget: React.FC = () => {
  const { streakDays, longestStreak } = useGamificationStore();
  const multiplier = streakMultiplier(streakDays);
  const nextMilestone = getNextMilestone(streakDays);

  return (
    <Card glow className="flex h-full min-h-[180px] flex-col">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Flame size={16} className="text-state-warning" />
          <CardTitle>Streak</CardTitle>
        </div>
        <span className="text-text-muted font-mono text-xs">BEST {longestStreak} DAYS</span>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="from-state-warning/15 to-state-error/10 border-state-warning/30 rounded-xl border bg-gradient-to-br p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-text-muted text-[10px] uppercase tracking-wider">Current Streak</p>
              <p className="font-display text-text-primary text-3xl font-bold">{streakDays}</p>
            </div>
            <motion.div
              animate={{ scale: [1, 1.08, 1] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              className="border-state-warning/40 bg-state-warning/10 text-state-warning rounded-lg border p-2.5"
            >
              <Flame size={20} />
            </motion.div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="border-border-subtle/60 bg-bg-elevated/70 rounded-lg border p-2.5">
            <p className="text-text-dim mb-1 inline-flex items-center gap-1 uppercase tracking-wide">
              <Shield size={12} />
              XP Boost
            </p>
            <p className="text-text-primary font-mono text-lg font-semibold">
              {multiplier.toFixed(2)}x
            </p>
          </div>
          <div className="border-border-subtle/60 bg-bg-elevated/70 rounded-lg border p-2.5">
            <p className="text-text-dim mb-1 inline-flex items-center gap-1 uppercase tracking-wide">
              <TimerReset size={12} />
              Next Goal
            </p>
            <p className="text-text-primary font-mono text-lg font-semibold">{nextMilestone}d</p>
          </div>
        </div>

        <ProgressBar
          current={Math.min(streakDays, nextMilestone)}
          max={nextMilestone}
          label="Milestone Progress"
          variant="health"
        />
      </CardContent>
    </Card>
  );
};
