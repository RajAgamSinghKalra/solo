import { doc, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '../firebase';
import type { UserProfile } from '@shared/types/user.types';

export async function updateUserProfile(uid: string, updates: Partial<UserProfile>): Promise<void> {
  const userRef = doc(db, 'users', uid);
  await setDoc(userRef, { ...updates, lastLoginAt: Timestamp.now() }, { merge: true });
}

export async function updateGamificationStats(
  uid: string,
  stats: {
    totalXP?: number;
    currentXP?: number;
    level?: number;
    streakDays?: number;
    longestStreak?: number;
  }
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  await setDoc(userRef, stats, { merge: true });
}
