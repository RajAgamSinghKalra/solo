import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { levelFromTotalXP, streakMultiplier, xpForLevel } from '@shared/constants/gamification';
import { updateGamificationStats } from '@/lib/repositories/userRepository';

interface XPAwardResult {
  leveledUp: boolean;
  previousLevel: number;
  newLevel: number;
  newCurrentXP: number;
  newTotalXP: number;
  xpNeeded: number;
}

interface GamificationState {
  level: number;
  totalXP: number;
  currentXP: number;
  xpNeeded: number;
  streakDays: number;
  longestStreak: number;

  // Transient animation state
  showLevelUp: boolean;
  xpGainAnimation: number;

  setStats: (stats: {
    level: number;
    totalXP: number;
    currentXP: number;
    streakDays: number;
    longestStreak: number;
  }) => void;
  addXP: (amount: number) => XPAwardResult;
  awardXP: (userId: string, baseXP: number) => Promise<XPAwardResult>;
  dismissLevelUp: () => void;
  reset: () => void;
}

const XP_ANIMATION_DURATION_MS = 2000;

function computeAwardResult(
  level: number,
  currentXP: number,
  totalXP: number,
  amount: number
): XPAwardResult {
  let nextLevel = level;
  let nextCurrentXP = currentXP + amount;

  while (nextCurrentXP >= xpForLevel(nextLevel)) {
    nextCurrentXP -= xpForLevel(nextLevel);
    nextLevel += 1;
  }

  return {
    leveledUp: nextLevel > level,
    previousLevel: level,
    newLevel: nextLevel,
    newCurrentXP: nextCurrentXP,
    newTotalXP: totalXP + amount,
    xpNeeded: xpForLevel(nextLevel),
  };
}

export const useGamificationStore = create<GamificationState>()(
  persist(
    (set, get) => ({
      level: 1,
      totalXP: 0,
      currentXP: 0,
      xpNeeded: xpForLevel(1),
      streakDays: 0,
      longestStreak: 0,
      showLevelUp: false,
      xpGainAnimation: 0,

      setStats: (stats) => {
        const derived = levelFromTotalXP(stats.totalXP);
        set({
          ...stats,
          level: derived.level,
          currentXP: derived.currentXP,
          xpNeeded: derived.xpNeeded,
        });
      },

      addXP: (amount) => {
        const earnedXP = Math.max(0, amount);
        const state = get();
        const result = computeAwardResult(state.level, state.currentXP, state.totalXP, earnedXP);

        set({
          level: result.newLevel,
          totalXP: result.newTotalXP,
          currentXP: result.newCurrentXP,
          xpNeeded: result.xpNeeded,
          xpGainAnimation: earnedXP,
          showLevelUp: result.leveledUp || state.showLevelUp,
        });

        setTimeout(() => set({ xpGainAnimation: 0 }), XP_ANIMATION_DURATION_MS);
        return result;
      },

      awardXP: async (userId, baseXP) => {
        const multiplier = streakMultiplier(get().streakDays);
        const earnedXP = Math.max(0, Math.round(baseXP * multiplier));
        const result = get().addXP(earnedXP);

        await updateGamificationStats(userId, {
          totalXP: result.newTotalXP,
          currentXP: result.newCurrentXP,
          level: result.newLevel,
        });

        return result;
      },

      dismissLevelUp: () => set({ showLevelUp: false }),

      reset: () =>
        set({
          level: 1,
          totalXP: 0,
          currentXP: 0,
          xpNeeded: xpForLevel(1),
          streakDays: 0,
          longestStreak: 0,
          showLevelUp: false,
          xpGainAnimation: 0,
        }),
    }),
    {
      name: 'gamification-storage',
      partialize: (state) => ({
        level: state.level,
        totalXP: state.totalXP,
        currentXP: state.currentXP,
        xpNeeded: state.xpNeeded,
        streakDays: state.streakDays,
        longestStreak: state.longestStreak,
      }),
    }
  )
);
