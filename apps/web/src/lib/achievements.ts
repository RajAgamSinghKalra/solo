export type AchievementMetricKey =
  | 'completedTasks'
  | 'streakDays'
  | 'longestStreak'
  | 'level'
  | 'totalXP';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'mythic';

export interface AchievementMetrics {
  completedTasks: number;
  streakDays: number;
  longestStreak: number;
  level: number;
  totalXP: number;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  metric: AchievementMetricKey;
  target: number;
  tier: AchievementTier;
}

export interface AchievementState extends AchievementDefinition {
  value: number;
  progress: number;
  unlocked: boolean;
}

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: 'first-quest',
    title: 'First Quest',
    description: 'Complete your first quest.',
    metric: 'completedTasks',
    target: 1,
    tier: 'bronze',
  },
  {
    id: 'quest-hunter',
    title: 'Quest Hunter',
    description: 'Complete 10 quests.',
    metric: 'completedTasks',
    target: 10,
    tier: 'silver',
  },
  {
    id: 'quest-commander',
    title: 'Quest Commander',
    description: 'Complete 50 quests.',
    metric: 'completedTasks',
    target: 50,
    tier: 'gold',
  },
  {
    id: 'streak-initiate',
    title: 'Streak Initiate',
    description: 'Reach a 3 day streak.',
    metric: 'streakDays',
    target: 3,
    tier: 'bronze',
  },
  {
    id: 'streak-keeper',
    title: 'Streak Keeper',
    description: 'Reach a 7 day streak.',
    metric: 'streakDays',
    target: 7,
    tier: 'silver',
  },
  {
    id: 'streak-legend',
    title: 'Streak Legend',
    description: 'Reach a 30 day streak.',
    metric: 'streakDays',
    target: 30,
    tier: 'mythic',
  },
  {
    id: 'rising-hunter',
    title: 'Rising Hunter',
    description: 'Reach level 5.',
    metric: 'level',
    target: 5,
    tier: 'silver',
  },
  {
    id: 'shadow-monarch',
    title: 'Shadow Monarch',
    description: 'Reach level 10.',
    metric: 'level',
    target: 10,
    tier: 'mythic',
  },
  {
    id: 'xp-collector',
    title: 'XP Collector',
    description: 'Earn 1,000 total XP.',
    metric: 'totalXP',
    target: 1000,
    tier: 'gold',
  },
  {
    id: 'xp-ascendant',
    title: 'XP Ascendant',
    description: 'Earn 5,000 total XP.',
    metric: 'totalXP',
    target: 5000,
    tier: 'mythic',
  },
];

export function evaluateAchievements(metrics: AchievementMetrics): AchievementState[] {
  return ACHIEVEMENT_DEFINITIONS.map((definition) => {
    const value = Math.max(0, metrics[definition.metric]);
    const progress = Math.min(1, value / definition.target);
    return {
      ...definition,
      value,
      progress,
      unlocked: value >= definition.target,
    };
  });
}
