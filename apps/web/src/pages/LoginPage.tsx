import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Swords, Shield, Zap, ArrowRight } from 'lucide-react';
import { signInWithGoogle } from '@/lib/auth';
import { useAuthStore } from '@/stores/authStore';
import { Navigate } from 'react-router-dom';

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
    } catch (err: any) {
      setError(err.message || 'Sign-in failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-solo-bg bg-grid-pattern relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      {/* Animated background elements */}
      <div className="pointer-events-none absolute inset-0">
        <div className="bg-neon-purple/5 animate-float absolute left-1/4 top-1/4 h-96 w-96 rounded-full blur-[100px]" />
        <div className="bg-neon-blue/5 animate-float absolute bottom-1/4 right-1/4 h-96 w-96 rounded-full blur-[100px] [animation-delay:1.5s]" />
        <div className="bg-neon-purple/3 absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[120px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md"
      >
        {/* Logo */}
        <div className="mb-8 text-center">
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
            className="from-neon-purple to-neon-blue shadow-glow-lg mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br"
          >
            <Swords size={36} className="text-white" />
          </motion.div>

          <motion.h1
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="font-display text-gradient mb-2 text-3xl font-bold"
          >
            SOLO CONSOLE
          </motion.h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="text-sm text-gray-500"
          >
            Level up your productivity. One quest at a time.
          </motion.p>
        </div>

        {/* Login card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="glass-card shadow-glow-sm p-8"
        >
          {/* Features */}
          <div className="mb-8 space-y-3">
            {[
              { icon: Swords, text: 'Transform tasks into quests', color: 'text-neon-purple' },
              { icon: Zap, text: 'Earn XP and level up', color: 'text-neon-amber' },
              { icon: Shield, text: 'Privacy-first local AI', color: 'text-neon-cyan' },
            ].map((feature, i) => (
              <motion.div
                key={feature.text}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.7 + i * 0.1 }}
                className="flex items-center gap-3"
              >
                <div className={`rounded-lg bg-white/5 p-1.5 ${feature.color}`}>
                  <feature.icon size={14} />
                </div>
                <span className="text-sm text-gray-400">{feature.text}</span>
              </motion.div>
            ))}
          </div>

          {/* Sign-in button */}
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            onClick={handleSignIn}
            disabled={isLoading}
            className="group flex w-full items-center justify-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-medium text-gray-900 transition-all duration-200 hover:bg-gray-100 disabled:opacity-50"
          >
            {isLoading ? (
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-gray-400 border-t-gray-900" />
            ) : (
              <>
                <svg viewBox="0 0 24 24" width="20" height="20">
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
                Sign in with Google
                <ArrowRight
                  size={16}
                  className="-translate-x-2 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100"
                />
              </>
            )}
          </motion.button>

          {error && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-neon-red mt-3 text-center text-xs"
            >
              {error}
            </motion.p>
          )}

          <p className="mt-4 text-center text-[10px] text-gray-600">
            Your data stays on your device. We only sync encrypted task data.
          </p>
        </motion.div>

        {/* Footer */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2 }}
          className="mt-6 text-center font-mono text-[10px] text-gray-700"
        >
          SYSTEM v0.1.0 // ARISE
        </motion.p>
      </motion.div>
    </div>
  );
};
