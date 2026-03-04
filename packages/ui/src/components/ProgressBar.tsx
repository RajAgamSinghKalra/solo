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
  xp: 'from-neon-purple via-neon-blue to-neon-cyan',
  health: 'from-neon-green to-neon-cyan',
  default: 'from-neon-purple to-neon-blue',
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
            <span className="text-xs font-medium uppercase tracking-wider text-gray-400">
              {label}
            </span>
          )}
          {showValues && (
            <span className="font-mono text-xs text-gray-400">
              {current}/{max}
            </span>
          )}
        </div>
      )}

      <div className="bg-solo-surface border-solo-border/30 relative h-2.5 overflow-hidden rounded-full border">
        {/* Glow background */}
        <div
          className="absolute inset-0 opacity-30 blur-sm"
          style={{
            width: `${percentage}%`,
            background: 'linear-gradient(90deg, #7c3aed, #00d4ff)',
          }}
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
