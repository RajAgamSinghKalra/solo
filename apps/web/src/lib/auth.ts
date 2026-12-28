/**
 * Platform detection and native auth bridge.
 *
 * On web -> uses Firebase signInWithPopup
 * On Android -> uses Capacitor Google Auth plugin, then
 *               signs in to Firebase using Google credential tokens.
 */

import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithCredential,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  auth,
  getFirebaseRuntimeState,
  prepareFirebaseRuntimeForWeb,
  type FirebaseRuntimeState,
} from './firebase';
import { createUserProfile } from './user-profile';

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
}

interface NativeGoogleAuthPlugin {
  initialize: (options?: {
    clientId?: string;
    scopes?: string[];
    grantOfflineAccess?: boolean;
  }) => Promise<void>;
  signIn: () => Promise<{
    authentication?: {
      idToken?: string;
      accessToken?: string;
    };
  }>;
  signOut: () => Promise<void>;
}

const NATIVE_GOOGLE_AUTH_MODULE = '@codetrix-studio/capacitor-google-auth';

function getCapacitorGlobal(): CapacitorGlobal | undefined {
  return (globalThis as { Capacitor?: CapacitorGlobal }).Capacitor;
}

function getGoogleWebClientId(): string | undefined {
  const clientId = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID?.trim();
  if (!clientId || clientId.startsWith('YOUR_WEB_CLIENT_ID')) return undefined;
  return clientId;
}

async function getNativeGoogleAuth(): Promise<NativeGoogleAuthPlugin> {
  // Dynamic import so native code is not part of normal web auth flow.
  const nativeModule = (await import(/* @vite-ignore */ NATIVE_GOOGLE_AUTH_MODULE)) as {
    GoogleAuth: NativeGoogleAuthPlugin;
  };
  return nativeModule.GoogleAuth;
}

let nativeAuthInitPromise: Promise<void> | null = null;

// Platform detection
function isNativePlatform(): boolean {
  const capacitor = getCapacitorGlobal();
  if (!capacitor) return false;

  if (typeof capacitor.isNativePlatform === 'function') {
    return capacitor.isNativePlatform();
  }

  if (typeof capacitor.getPlatform === 'function') {
    return capacitor.getPlatform() !== 'web';
  }

  return true;
}

// Initialize the native bridge once at app boot on Android.
export async function initializeAuthBridge(): Promise<void> {
  if (!isNativePlatform()) return;
  if (nativeAuthInitPromise) {
    await nativeAuthInitPromise;
    return;
  }

  nativeAuthInitPromise = (async () => {
    const googleAuth = await getNativeGoogleAuth();
    const options: {
      clientId?: string;
      scopes: string[];
      grantOfflineAccess: boolean;
    } = {
      scopes: ['profile', 'email'],
      grantOfflineAccess: true,
    };

    const clientId = getGoogleWebClientId();
    if (clientId) {
      options.clientId = clientId;
    }

    await googleAuth.initialize(options);
  })();

  await nativeAuthInitPromise;
}

// Google Provider (web)
const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('https://www.googleapis.com/auth/userinfo.email');
googleProvider.addScope('https://www.googleapis.com/auth/userinfo.profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Sign In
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

/** A disposable account whose SDK endpoints are always local emulators. */
export async function signInToLocalDemo(): Promise<void> {
  const runtime = await prepareFirebaseRuntimeForWeb();
  if (
    !runtime.emulatorsRequested ||
    runtime.authMode !== 'emulator' ||
    runtime.firestoreMode !== 'emulator'
  ) {
    throw new Error('The local demo requires both Firebase emulators.');
  }
  const { user } = await signInAnonymously(auth);
  await createUserProfile(user);
  const { taskRepository } = await import('./repositories/taskRepository');
  if ((await taskRepository.list(user.uid, { limit: 1 })).length === 0) {
    await taskRepository.createMany(user.uid, [
      { title: 'Plan the next project milestone', difficulty: 'C', estimateMinutes: 30 },
      { title: 'Review an open pull request', difficulty: 'D', estimateMinutes: 20 },
    ]);
  }
}

// Web: standard Firebase popup
async function signInWeb(): Promise<User> {
  await prepareFirebaseRuntimeForWeb();

  const runtime = getFirebaseRuntimeState();
  if (runtime.emulatorsRequested && runtime.authMode !== 'emulator' && runtime.usingDemoConfig) {
    throw createAuthError(
      'Firebase Auth emulator is not running on localhost:9099. Start emulators or set real Firebase web config and VITE_USE_EMULATORS=false.',
      'auth/emulator-unavailable'
    );
  }

  if (!runtime.emulatorsRequested && runtime.usingDemoConfig) {
    throw createAuthError(
      'Firebase web credentials are still set to demo values. Add real VITE_FIREBASE_* values or enable emulators.',
      'auth/configuration-required'
    );
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    throw mapWebSignInError(error, runtime);
  }
}

// Android: Capacitor Google Auth -> Firebase credential
async function signInNative(): Promise<User> {
  await initializeAuthBridge();
  const googleAuth = await getNativeGoogleAuth();
  const googleUser = await googleAuth.signIn();

  const idToken = googleUser.authentication?.idToken;
  const accessToken = googleUser.authentication?.accessToken;
  if (!idToken && !accessToken) {
    throw new Error('Google Sign-In did not return auth tokens.');
  }

  const credential = GoogleAuthProvider.credential(idToken ?? null, accessToken ?? null);
  const result = await signInWithCredential(auth, credential);
  return result.user;
}

// Sign Out
export async function signOut(): Promise<void> {
  if (isNativePlatform()) {
    try {
      await initializeAuthBridge();
      const googleAuth = await getNativeGoogleAuth();
      await googleAuth.signOut();
    } catch {
      // Continue and sign out from Firebase even if native sign-out fails.
    }
  }

  await firebaseSignOut(auth);
}

// Auth State Observer
export function onAuthChange(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

interface AuthErrorWithCode extends Error {
  code?: string;
}

function createAuthError(message: string, code?: string): AuthErrorWithCode {
  const error = new Error(message) as AuthErrorWithCode;
  if (code) {
    error.code = code;
  }
  return error;
}

function getErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  if (!('code' in error)) return undefined;

  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

function mapWebSignInError(error: unknown, runtime: FirebaseRuntimeState): AuthErrorWithCode {
  const code = getErrorCode(error);

  if (code === 'auth/popup-closed-by-user') {
    if (runtime.emulatorsRequested && runtime.authMode !== 'emulator') {
      return createAuthError(
        'Google sign-in popup could not reach localhost:9099. Start Firebase emulators or disable emulator mode.',
        'auth/emulator-unavailable'
      );
    }

    return createAuthError(
      'Google sign-in popup was closed before authentication completed. Please try again.',
      code
    );
  }

  if (code === 'auth/popup-blocked') {
    return createAuthError(
      'Your browser blocked the sign-in popup. Please allow popups and retry.',
      code
    );
  }

  if (code === 'auth/unauthorized-domain') {
    return createAuthError(
      'This domain is not authorized for Firebase Google sign-in. Add it in Firebase Authentication settings.',
      code
    );
  }

  if (code === 'auth/operation-not-allowed') {
    return createAuthError(
      'Google sign-in is disabled in Firebase Authentication. Enable Google provider in the Firebase console.',
      code
    );
  }

  if (code === 'auth/invalid-api-key') {
    return createAuthError(
      'Firebase API key is invalid. Check your VITE_FIREBASE_* environment configuration.',
      code
    );
  }

  if (error instanceof Error) {
    return error as AuthErrorWithCode;
  }

  return createAuthError('Sign-in failed. Please try again.');
}
