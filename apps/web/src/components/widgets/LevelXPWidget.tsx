import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Star, Zap } from 'lucide-react';
import { useGamificationStore } from '@/stores/gamificationStore';
import { Card, CardContent, CardHeader, CardTitle } from '@ui/components/Card';
import { ProgressBar } from '@ui/components/ProgressBar';

export const LevelXPWidget: React.FC = () => {
  const { level, currentXP, xpNeeded, totalXP, xpGainAnimation } = useGamificationStore();
  const remainingXP = Math.max(0, xpNeeded - currentXP);

  return (
    <Card glow className="flex h-full min-h-[180px] flex-col">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Star size={16} className="text-accent-secondary" />
          <CardTitle>Level & XP</CardTitle>
        </div>
        <span className="text-text-muted font-mono text-xs">
          TOTAL {totalXP.toLocaleString()} XP
        </span>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="from-accent-primary/15 to-accent-secondary/15 border-accent-primary/30 relative rounded-xl border bg-gradient-to-br p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-text-muted text-[10px] uppercase tracking-wider">Current Level</p>
              <p className="font-display text-text-primary text-3xl font-bold">{level}</p>
            </div>
            <motion.div
              animate={{ rotate: [0, 10, -8, 0] }}
              transition={{ duration: 1.8, ease: 'easeInOut', repeat: Infinity, repeatDelay: 1.8 }}
              className="text-accent-secondary border-accent-secondary/40 bg-accent-secondary/10 rounded-lg border p-2.5"
            >
              <Sparkles size={20} />
            </motion.div>
          </div>

          {xpGainAnimation > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="text-state-success absolute right-3 top-2 inline-flex items-center gap-1 text-xs font-semibold"
            >
              <Zap size={12} />+{xpGainAnimation} XP
            </motion.div>
          )}
        </div>

        <ProgressBar
          current={currentXP}
          max={xpNeeded}
          label={`Progress to Level ${level + 1}`}
          variant="xp"
        />

        <div className="text-text-muted flex items-center justify-between text-xs">
          <span>{remainingXP.toLocaleString()} XP to next level</span>
          <span className="font-mono">{Math.round((currentXP / xpNeeded) * 100)}%</span>
        </div>
      </CardContent>
    </Card>
  );
};
