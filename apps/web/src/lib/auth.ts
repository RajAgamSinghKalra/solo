/**
 * Platform detection and native auth bridge.
 *
 * On web → uses Firebase signInWithPopup (existing flow)
 * On Android → uses Capacitor Google Auth plugin, then
 *              signs into Firebase with the returned credential
 *
 * This module is the ONLY place where platform branching happens
 * for authentication. The rest of the app just calls these functions.
 */

import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import { auth } from './firebase';
import { createUserProfile } from './user-profile';

// ── Platform detection ─────────────────────────
export function isNativePlatform(): boolean {
  return typeof (window as any).Capacitor !== 'undefined';
}

// ── Google Provider (web) ──────────────────────
const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('https://www.googleapis.com/auth/userinfo.email');
googleProvider.addScope('https://www.googleapis.com/auth/userinfo.profile');

// ── Sign In ────────────────────────────────────
export async function signInWithGoogle(): Promise<User> {
  let user: User;

  if (isNativePlatform()) {
    user = await signInNative();
  } else {
    user = await signInWeb();
  }

  // Create or update user profile in Firestore
  await createUserProfile(user);
  return user;
}

/** Web: standard Firebase popup */
async function signInWeb(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

/** Android: Capacitor Google Auth → Firebase credential */
async function signInNative(): Promise<User> {
  // Dynamic import so that Capacitor code is NOT bundled in web builds
  const { GoogleAuth } = await import('@codetrix-studio/capacitor-google-auth');

  // Trigger the native Google Sign-In dialog
  const googleUser = await GoogleAuth.signIn();

  // Build a Firebase credential from the ID token returned by the plugin
  const idToken = googleUser.authentication.idToken;
  const credential = GoogleAuthProvider.credential(idToken);

  // Sign in to Firebase with that credential
  const result = await signInWithCredential(auth, credential);
  return result.user;
}

// ── Sign Out ───────────────────────────────────
export async function signOut(): Promise<void> {
  if (isNativePlatform()) {
    try {
      const { GoogleAuth } = await import('@codetrix-studio/capacitor-google-auth');
      await GoogleAuth.signOut();
    } catch {
      // If native sign-out fails, still sign out of Firebase
    }
  }
  await firebaseSignOut(auth);
}

// ── Auth State Observer ────────────────────────
export function onAuthChange(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}
