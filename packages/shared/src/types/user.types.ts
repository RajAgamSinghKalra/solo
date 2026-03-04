export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  createdAt: unknown; // Firestore Timestamp
  lastLoginAt: unknown;

  // Gamification
  level: number;
  totalXP: number;
  currentXP: number;
  streakDays: number;
  longestStreak: number;

  // Preferences
  theme: 'dark' | 'light' | 'system';
  defaultPresetId: string | null;
  notificationsEnabled: boolean;
  offlineModeEnabled: boolean;
}
