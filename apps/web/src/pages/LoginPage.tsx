import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Dumbbell, Shield, Sparkles, Swords, Target } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { signInToLocalDemo, signInWithGoogle } from '@/lib/auth';
import { useAuthStore } from '@/stores/authStore';

export const LoginPage: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    return <Navigate to="/app" replace />;
  }

  const handleSignIn = async () => {
    setIsLoading(true);
    setError('');
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setError(getSignInErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemo = async () => {
    setIsLoading(true);
    setError('');
    try {
      await signInToLocalDemo();
    } catch {
      setError(
        'Could not start the local demo. Check that the Auth and Firestore emulators are running.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-grid-pattern bg-hud-noise relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_55%_at_12%_0%,rgba(249,115,22,0.22),transparent_62%),radial-gradient(55%_45%_at_88%_10%,rgba(34,211,238,0.18),transparent_60%)]" />
      <div className="scanline-overlay pointer-events-none absolute inset-0 opacity-45" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative z-10 grid w-full max-w-6xl gap-6 lg:grid-cols-[1.2fr_0.8fr]"
      >
        <section className="widget-shell relative overflow-hidden rounded-3xl p-6 sm:p-8 lg:p-10">
          <div className="pointer-events-none absolute right-0 top-0 h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.24)_0%,transparent_70%)]" />

          <div className="mb-10 flex items-center gap-3">
            <div className="from-accent-primary to-accent-secondary shadow-glow-sm flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br">
              <Swords size={24} className="text-text-inverse" />
            </div>
            <div>
              <p className="font-display text-gradient text-4xl leading-none tracking-[0.08em]">
                SOLO
              </p>
              <p className="text-text-dim font-mono text-[11px] uppercase tracking-[0.14em]">
                Command Console
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <h1 className="text-text-primary max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">
              Rebuilt for focus, flow, and visible progress every session.
            </h1>
            <p className="text-text-muted max-w-2xl text-sm sm:text-base">
              Plan work like a system, track execution in real time, and turn consistency into XP.
              This is your mission board, not another todo list.
            </p>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              {
                icon: Target,
                label: 'Execution Lanes',
                detail: 'Backlog to completed with scheduled blocks.',
              },
              {
                icon: Dumbbell,
                label: 'Bodybuilding Mode',
                detail: 'Reshape widgets around your training days.',
              },
              {
                icon: Sparkles,
                label: 'AI Actions',
                detail: 'Review, apply, and undo changes safely.',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="border-border-subtle/75 bg-bg-elevated/45 rounded-2xl border p-3"
              >
                <div className="text-accent-secondary border-accent-secondary/30 bg-accent-secondary/10 mb-2 inline-flex h-8 w-8 items-center justify-center rounded-lg border">
                  <item.icon size={16} />
                </div>
                <p className="text-text-primary text-sm font-semibold">{item.label}</p>
                <p className="text-text-dim mt-1 text-xs leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-card rounded-3xl p-6 sm:p-8">
          <h2 className="text-text-primary text-xl font-semibold">Sign in to continue</h2>
          <p className="text-text-dim mt-1 text-sm">
            Use your Google account to load your workspace.
          </p>

          <div className="border-border-subtle/75 bg-bg-elevated/45 mt-6 space-y-3 rounded-2xl border p-4">
            {[
              { icon: Shield, text: 'Secure Firebase auth and sync' },
              { icon: Sparkles, text: 'Local-first AI planning workflow' },
              { icon: Swords, text: 'Gamified progress with XP and streaks' },
            ].map((item) => (
              <div key={item.text} className="text-text-muted flex items-center gap-2.5 text-sm">
                <span className="text-accent-primary border-accent-primary/30 bg-accent-primary/12 inline-flex h-7 w-7 items-center justify-center rounded-lg border">
                  <item.icon size={14} />
                </span>
                {item.text}
              </div>
            ))}
          </div>

          <button
            onClick={handleSignIn}
            disabled={isLoading}
            className="from-accent-primary to-accent-secondary text-text-inverse shadow-glow-sm hover:shadow-glow-md mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-4 py-3 text-sm font-semibold transition disabled:opacity-60"
          >
            {isLoading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/55 border-t-white" />
            ) : (
              <>
                <GoogleMark />
                Continue with Google
                <ArrowRight size={15} />
              </>
            )}
          </button>

          {import.meta.env.VITE_USE_EMULATORS === 'true' && (
            <button
              onClick={handleDemo}
              disabled={isLoading}
              className="text-text-secondary border-border-subtle mt-3 w-full rounded-xl border px-4 py-3 text-sm disabled:opacity-60"
            >
              Open local demo
            </button>
          )}

          {error && <p className="text-state-error mt-3 text-xs">{error}</p>}

          <p className="text-text-dim mt-5 font-mono text-[10px] uppercase tracking-[0.1em]">
            Data remains yours. Sync can run offline when enabled.
          </p>
        </section>
      </motion.div>
    </div>
  );
};

const GoogleMark: React.FC = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

type AuthErrorLike = {
  code?: unknown;
  message?: unknown;
};

function getSignInErrorMessage(error: unknown): string {
  if (!error || typeof error !== 'object') {
    return 'Sign-in failed. Please try again.';
  }

  const authError = error as AuthErrorLike;
  const code = typeof authError.code === 'string' ? authError.code : '';

  if (code === 'auth/emulator-unavailable') {
    return 'Local Firebase Auth emulator is offline. Start emulators or disable emulator mode.';
  }

  if (code === 'auth/configuration-required') {
    return 'Firebase config is incomplete. Add real Firebase env values or run emulators.';
  }

  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in popup was closed before completion. Please try again.';
  }

  if (code === 'auth/popup-blocked') {
    return 'Popup blocked by browser. Allow popups for this site and try again.';
  }

  if (typeof authError.message === 'string' && authError.message.trim().length > 0) {
    return authError.message;
  }

  return 'Sign-in failed. Please try again.';
}
