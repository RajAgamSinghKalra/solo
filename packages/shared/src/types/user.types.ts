import { z } from 'zod';
import { TimestampLikeSchema } from '../schemas/common.schema';

export const UserThemeSchema = z.enum(['dark', 'light', 'system']);
export type UserTheme = z.infer<typeof UserThemeSchema>;

export const UserProfileSchema = z.object({
  uid: z.string().min(1),
  email: z.union([z.string().email(), z.literal('')]),
  displayName: z.string().min(1).max(100),
  photoURL: z.string().url().nullable().or(z.string().nullable()),
  createdAt: TimestampLikeSchema,
  lastLoginAt: TimestampLikeSchema,

  // Gamification
  level: z.number().int().min(1).max(9999),
  totalXP: z.number().int().min(0).max(99_999_999),
  currentXP: z.number().int().min(0).max(99_999_999),
  streakDays: z.number().int().min(0),
  longestStreak: z.number().int().min(0),

  // Preferences
  theme: UserThemeSchema,
  defaultPresetId: z.string().min(1).nullable(),
  notificationsEnabled: z.boolean(),
  offlineModeEnabled: z.boolean(),
});

export type UserProfile = z.infer<typeof UserProfileSchema>;
