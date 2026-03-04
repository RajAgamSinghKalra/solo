import { create } from 'zustand';
import { levelFromTotalXP, streakMultiplier } from '@shared/constants/gamification';
import { updateGamificationStats } from '@/lib/repositories/userRepository';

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

  awardXP: (userId: string, baseXP: number) => Promise<void>;
  dismissLevelUp: () => void;
}

export const useGamificationStore = create<GamificationState>((set, get) => ({
  level: 1,
  totalXP: 0,
  currentXP: 0,
  xpNeeded: 100,
  streakDays: 0,
  longestStreak: 0,
  showLevelUp: false,
  xpGainAnimation: 0,

  setStats: (stats) => {
    const { level, currentXP, xpNeeded } = levelFromTotalXP(stats.totalXP);
    set({
      ...stats,
      level,
      currentXP,
      xpNeeded,
    });
  },

  awardXP: async (userId, baseXP) => {
    const state = get();
    const multiplier = streakMultiplier(state.streakDays);
    const earnedXP = Math.round(baseXP * multiplier);
    const newTotalXP = state.totalXP + earnedXP;
    const { level: newLevel, currentXP, xpNeeded } = levelFromTotalXP(newTotalXP);

    const didLevelUp = newLevel > state.level;

    set({
      totalXP: newTotalXP,
      currentXP,
      xpNeeded,
      level: newLevel,
      xpGainAnimation: earnedXP,
      showLevelUp: didLevelUp,
    });

    // Sync to Firestore
    await updateGamificationStats(userId, {
      totalXP: newTotalXP,
      currentXP,
      level: newLevel,
    });

    // Clear animation after delay
    setTimeout(() => set({ xpGainAnimation: 0 }), 2000);
  },

  dismissLevelUp: () => set({ showLevelUp: false }),
}));
