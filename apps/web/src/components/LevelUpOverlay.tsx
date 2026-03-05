import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGamificationStore } from '@/stores/gamificationStore';

/**
 * Full-screen level-up celebration overlay.
 * Auto-dismisses after 4 seconds or on click.
 */
export const LevelUpOverlay: React.FC = () => {
  const { showLevelUp, level, dismissLevelUp } = useGamificationStore();

  useEffect(() => {
    if (showLevelUp) {
      const timer = setTimeout(dismissLevelUp, 4000);
      return () => clearTimeout(timer);
    }
  }, [showLevelUp, dismissLevelUp]);

  return (
    <AnimatePresence>
      {showLevelUp && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={dismissLevelUp}
          className="bg-bg-overlay/85 fixed inset-0 z-50 flex cursor-pointer items-center justify-center backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.5, opacity: 0 }}
            transition={{ type: 'spring', damping: 15 }}
            className="text-center"
          >
            <motion.div
              animate={{ rotate: [0, 360] }}
              transition={{ duration: 2, ease: 'linear', repeat: Infinity }}
              className="border-accent-secondary/45 shadow-glow-neon mx-auto mb-6 flex h-32 w-32 items-center justify-center rounded-full border-4"
            >
              <span className="font-display text-gradient text-5xl font-bold">{level}</span>
            </motion.div>

            <motion.h2
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="font-display text-text-primary mb-2 text-4xl font-bold tracking-[0.08em]"
            >
              LEVEL UP!
            </motion.h2>

            <motion.p
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="text-text-muted text-sm"
            >
              You reached Level {level}. Keep building momentum.
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
