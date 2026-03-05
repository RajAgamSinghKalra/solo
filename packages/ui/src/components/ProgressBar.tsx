import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../lib/utils';

interface ProgressBarProps {
  current: number;
  max: number;
  label?: string;
  showValues?: boolean;
  className?: string;
  variant?: 'xp' | 'health' | 'default';
  animated?: boolean;
}

const variantStyles = {
  xp: 'from-accent-primary via-state-warning to-accent-secondary',
  health: 'from-state-success to-accent-cyan',
  default: 'from-accent-secondary to-accent-primary',
};

export const ProgressBar: React.FC<ProgressBarProps> = ({
  current,
  max,
  label,
  showValues = true,
  className,
  variant = 'xp',
  animated = true,
}) => {
  const percentage = max > 0 ? Math.min((current / max) * 100, 100) : 0;

  return (
    <div className={cn('space-y-1.5', className)}>
      {(label || showValues) && (
        <div className="flex items-center justify-between">
          {label && (
            <span className="text-text-muted text-[11px] font-semibold uppercase tracking-[0.08em]">
              {label}
            </span>
          )}
          {showValues && (
            <span className="text-text-muted font-mono text-[11px]">
              {current}/{max}
            </span>
          )}
        </div>
      )}

      <div className="border-border-subtle/55 bg-bg-surface relative h-2.5 overflow-hidden rounded-full border">
        {/* Glow background */}
        <div
          className="bg-gradient-accent absolute inset-0 opacity-30 blur-[5px]"
          style={{ width: `${percentage}%` }}
        />

        {/* Fill bar */}
        <motion.div
          className={cn(
            'absolute inset-y-0 left-0 rounded-full bg-gradient-to-r',
            variantStyles[variant]
          )}
          initial={animated ? { width: 0 } : { width: `${percentage}%` }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />

        {/* Shimmer effect */}
        {percentage > 0 && (
          <div
            className="shimmer absolute inset-y-0 left-0 rounded-full"
            style={{ width: `${percentage}%` }}
          />
        )}
      </div>
    </div>
  );
};
