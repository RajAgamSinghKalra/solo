import { doc, setDoc, getDoc, Timestamp } from 'firebase/firestore';
import { db } from './firebase';
import type { User } from 'firebase/auth';
import type { UserProfile } from '@shared/types/user.types';

export async function createUserProfile(user: User): Promise<void> {
  const userRef = doc(db, 'users', user.uid);
  const existingProfile = await getDoc(userRef);

  if (existingProfile.exists()) {
    await setDoc(userRef, { lastLoginAt: Timestamp.now() }, { merge: true });
    return;
  }

  const profile: UserProfile = {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || 'Solo Player',
    photoURL: user.photoURL,
    createdAt: Timestamp.now(),
    lastLoginAt: Timestamp.now(),
    level: 1,
    totalXP: 0,
    currentXP: 0,
    streakDays: 0,
    longestStreak: 0,
    theme: 'dark',
    defaultPresetId: null,
    notificationsEnabled: true,
    offlineModeEnabled: false,
  };

  await setDoc(userRef, profile);
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const userRef = doc(db, 'users', uid);
  const snapshot = await getDoc(userRef);
  if (!snapshot.exists()) return null;
  return snapshot.data() as UserProfile;
}
