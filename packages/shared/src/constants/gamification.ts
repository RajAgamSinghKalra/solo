import type { TaskDifficulty } from '../types/task.types';

/** XP reward for each difficulty tier */
export const DIFFICULTY_XP: Record<TaskDifficulty, number> = {
  E: 10,
  D: 25,
  C: 50,
  B: 100,
  A: 200,
  S: 500,
};

/** Difficulty labels */
export const DIFFICULTY_LABELS: Record<TaskDifficulty, string> = {
  E: 'E-Rank',
  D: 'D-Rank',
  C: 'C-Rank',
  B: 'B-Rank',
  A: 'A-Rank',
  S: 'S-Rank',
};

/** XP needed to reach next level: level * 100 */
export function xpForLevel(level: number): number {
  return level * 100;
}

/** Calculate level from total XP */
export function levelFromTotalXP(totalXP: number): {
  level: number;
  currentXP: number;
  xpNeeded: number;
} {
  let level = 1;
  let remaining = totalXP;

  while (remaining >= xpForLevel(level)) {
    remaining -= xpForLevel(level);
    level++;
  }

  return {
    level,
    currentXP: remaining,
    xpNeeded: xpForLevel(level),
  };
}

/** Streak bonus multiplier */
export function streakMultiplier(streakDays: number): number {
  if (streakDays >= 30) return 2.0;
  if (streakDays >= 14) return 1.5;
  if (streakDays >= 7) return 1.25;
  if (streakDays >= 3) return 1.1;
  return 1.0;
}

/** Max tasks per day recommendation */
export const MAX_DAILY_TASKS = 6;

/** Time block hours */
export const TIME_BLOCKS = {
  morning: { label: 'Morning', start: '06:00', end: '12:00', icon: '🌅' },
  afternoon: { label: 'Afternoon', start: '12:00', end: '18:00', icon: '☀️' },
  evening: { label: 'Evening', start: '18:00', end: '23:00', icon: '🌙' },
} as const;
