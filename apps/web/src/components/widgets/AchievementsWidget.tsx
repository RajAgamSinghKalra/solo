import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Lock, Medal, Trophy } from 'lucide-react';
import { useGamificationStore } from '@/stores/gamificationStore';
import { useTaskStore } from '@/stores/taskStore';
import { evaluateAchievements, type AchievementTier } from '@/lib/achievements';
import { Card, CardContent, CardHeader, CardTitle } from '@ui/components/Card';

const tierStyles: Record<AchievementTier, string> = {
  bronze: 'text-amber-300 border-amber-400/30 bg-amber-400/10',
  silver: 'text-slate-300 border-slate-300/30 bg-slate-300/10',
  gold: 'text-yellow-300 border-yellow-400/40 bg-yellow-300/10',
  mythic: 'text-accent-secondary border-accent-secondary/40 bg-accent-secondary/10',
};

export const AchievementsWidget: React.FC = () => {
  const { level, totalXP, streakDays, longestStreak } = useGamificationStore();
  const { tasks } = useTaskStore();
  const [recentUnlockId, setRecentUnlockId] = useState<string | null>(null);
  const previousUnlockedIdsRef = useRef<Set<string>>(new Set());

  const completedTasks = useMemo(
    () => tasks.filter((task) => task.status === 'completed').length,
    [tasks]
  );

  const achievementStates = useMemo(
    () =>
      evaluateAchievements({
        completedTasks,
        level,
        totalXP,
        streakDays,
        longestStreak,
      }),
    [completedTasks, level, totalXP, streakDays, longestStreak]
  );

  const unlockedCount = achievementStates.filter((achievement) => achievement.unlocked).length;

  useEffect(() => {
    const unlockedIds = new Set(
      achievementStates
        .filter((achievement) => achievement.unlocked)
        .map((achievement) => achievement.id)
    );

    for (const achievementId of unlockedIds) {
      if (!previousUnlockedIdsRef.current.has(achievementId)) {
        setRecentUnlockId(achievementId);
        const timer = setTimeout(() => setRecentUnlockId(null), 2400);
        previousUnlockedIdsRef.current = unlockedIds;
        return () => clearTimeout(timer);
      }
    }

    previousUnlockedIdsRef.current = unlockedIds;
    return undefined;
  }, [achievementStates]);

  return (
    <Card glow className="flex h-full min-h-[280px] flex-col">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Trophy size={16} className="text-accent-secondary" />
          <CardTitle>Achievements</CardTitle>
        </div>
        <span className="text-text-muted font-mono text-xs">
          {unlockedCount}/{achievementStates.length} UNLOCKED
        </span>
      </CardHeader>

      <CardContent className="min-h-0 flex-1 overflow-y-auto pr-1">
        <div className="space-y-2">
          {achievementStates.map((achievement) => {
            const progressPercent = Math.round(achievement.progress * 100);
            return (
              <motion.div
                key={achievement.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-lg border px-3 py-2 ${tierStyles[achievement.tier]} ${
                  achievement.unlocked ? '' : 'opacity-80'
                } ${recentUnlockId === achievement.id ? 'shadow-glow-blue' : ''}`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold uppercase tracking-wide">
                      {achievement.title}
                    </p>
                    <p className="truncate text-[11px] opacity-80">{achievement.description}</p>
                  </div>
                  {achievement.unlocked ? (
                    <CheckCircle2 size={14} className="shrink-0" />
                  ) : (
                    <Lock size={14} className="shrink-0" />
                  )}
                </div>
                <div className="bg-bg-canvas/60 relative h-1.5 overflow-hidden rounded-full">
                  <div
                    className="bg-gradient-accent absolute inset-y-0 left-0 rounded-full transition-[width] duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between font-mono text-[10px] uppercase opacity-80">
                  <span className="inline-flex items-center gap-1">
                    <Medal size={10} />
                    {achievement.tier}
                  </span>
                  <span>
                    {achievement.value}/{achievement.target}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
