import React from 'react';
import { cn } from '../lib/utils';
import type { TaskDifficulty } from '@shared/types/task.types';

const difficultyStyles: Record<TaskDifficulty, string> = {
  E: 'bg-rank-E/15 text-rank-E border-rank-E/30',
  D: 'bg-rank-D/15 text-rank-D border-rank-D/30',
  C: 'bg-rank-C/15 text-rank-C border-rank-C/30',
  B: 'bg-rank-B/15 text-rank-B border-rank-B/30',
  A: 'bg-rank-A/15 text-rank-A border-rank-A/30',
  S: 'bg-rank-S/15 text-rank-S border-rank-S/30 animate-glow-pulse',
};

interface BadgeProps {
  difficulty: TaskDifficulty;
  className?: string;
}

export const DifficultyBadge: React.FC<BadgeProps> = ({ difficulty, className }) => {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-2 py-0.5 text-xs font-bold tracking-wider',
        difficultyStyles[difficulty],
        className
      )}
    >
      {difficulty}
    </span>
  );
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

const statusStyles: Record<string, string> = {
  backlog: 'bg-gray-500/15 text-gray-400 border-gray-500/30',
  today: 'bg-neon-blue/15 text-neon-blue border-neon-blue/30',
  'in-progress': 'bg-neon-amber/15 text-neon-amber border-neon-amber/30',
  completed: 'bg-neon-green/15 text-neon-green border-neon-green/30',
  archived: 'bg-gray-600/15 text-gray-500 border-gray-600/30',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className }) => {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium capitalize',
        statusStyles[status] || statusStyles.backlog,
        className
      )}
    >
      {status.replace('-', ' ')}
    </span>
  );
};
