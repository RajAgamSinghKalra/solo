import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Clock, ArrowRight, Trash2, Zap } from 'lucide-react';
import type { Task } from '@shared/types/task.types';
import { DifficultyBadge } from '@ui/components/Badge';
import { DIFFICULTY_XP } from '@shared/constants/gamification';

interface TaskCardProps {
  task: Task;
  onComplete: (taskId: string) => void;
  onStatusChange: (taskId: string, status: Task['status']) => void;
  onDelete: (taskId: string) => void;
}

const statusTransitions: Record<string, Task['status'][]> = {
  backlog: ['today'],
  today: ['in-progress'],
  'in-progress': ['completed'],
  completed: [],
};

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onComplete,
  onStatusChange,
  onDelete,
}) => {
  const isCompleted = task.status === 'completed';
  const xp = task.xpReward || DIFFICULTY_XP[task.difficulty];
  const nextStatuses = statusTransitions[task.status] || [];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      whileHover={{ scale: 1.01 }}
      className={`glass-card group cursor-default p-3 transition-all duration-200 ${isCompleted ? 'opacity-60' : ''} `}
    >
      <div className="flex items-start gap-3">
        {/* Complete button */}
        <button
          onClick={() => {
            if (!isCompleted) onComplete(task.id);
          }}
          disabled={isCompleted}
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
            isCompleted
              ? 'bg-neon-green/20 border-neon-green text-neon-green'
              : 'hover:border-neon-green hover:text-neon-green border-gray-600'
          } `}
        >
          {isCompleted && <CheckCircle2 size={12} />}
        </button>

        {/* Content */}
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2">
            <h4
              className={`truncate text-sm font-medium ${
                isCompleted ? 'text-gray-500 line-through' : 'text-gray-200'
              }`}
            >
              {task.title}
            </h4>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <DifficultyBadge difficulty={task.difficulty} />

            <span className="text-neon-amber inline-flex items-center gap-1 text-xs">
              <Zap size={10} />
              {xp} XP
            </span>

            {task.estimateMinutes > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                <Clock size={10} />
                {task.estimateMinutes}m
              </span>
            )}

            {task.tags.length > 0 && <span className="text-xs text-gray-600">#{task.tags[0]}</span>}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          {nextStatuses.map((status) => (
            <button
              key={status}
              onClick={() =>
                status === 'completed' ? onComplete(task.id) : onStatusChange(task.id, status)
              }
              className="hover:text-neon-blue hover:bg-neon-blue/10 rounded p-1 text-gray-500 transition-colors"
              title={`Move to ${status}`}
            >
              <ArrowRight size={14} />
            </button>
          ))}
          <button
            onClick={() => onDelete(task.id)}
            className="hover:text-neon-red hover:bg-neon-red/10 rounded p-1 text-gray-500 transition-colors"
            title="Delete"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </motion.div>
  );
};
