import React from 'react';
import { cn } from '../lib/utils';
import type { TaskDifficulty, TaskStatus } from '@shared/types/task.types';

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
  status: TaskStatus | string;
  className?: string;
}

const statusStyles: Record<TaskStatus, string> = {
  backlog: 'border-text-dim/30 bg-text-dim/15 text-text-muted',
  today: 'border-accent-secondary/30 bg-accent-secondary/15 text-accent-secondary',
  'in-progress': 'border-state-warning/30 bg-state-warning/15 text-state-warning',
  completed: 'border-state-success/30 bg-state-success/15 text-state-success',
  archived: 'border-border-subtle/40 bg-bg-elevated/70 text-text-dim',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className }) => {
  const normalizedStatus = (status in statusStyles ? status : 'backlog') as TaskStatus;

  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium capitalize',
        statusStyles[normalizedStatus],
        className
      )}
    >
      {status.replace('-', ' ')}
    </span>
  );
};
