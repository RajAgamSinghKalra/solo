import React from 'react';
import { AnimatePresence } from 'framer-motion';
import { Swords, Inbox, Sun, Loader, CheckCircle } from 'lucide-react';
import type { TaskStatus } from '@shared/types/task.types';
import { useTaskStore } from '@/stores/taskStore';
import { useAuthStore } from '@/stores/authStore';
import { useGamificationStore } from '@/stores/gamificationStore';
import { Card, CardHeader, CardTitle, CardContent } from '@ui/components/Card';
import { TaskCard } from './TaskCard';

const statusSections: {
  status: TaskStatus;
  label: string;
  icon: React.ElementType;
  color: string;
}[] = [
  { status: 'today', label: 'Today', icon: Sun, color: 'text-neon-blue' },
  { status: 'in-progress', label: 'In Progress', icon: Loader, color: 'text-neon-amber' },
  { status: 'completed', label: 'Completed', icon: CheckCircle, color: 'text-neon-green' },
  { status: 'backlog', label: 'Backlog', icon: Inbox, color: 'text-gray-500' },
];

export const QuestBoard: React.FC = () => {
  const { user } = useAuthStore();
  const { tasks, completeTask, updateTaskStatus, removeTask } = useTaskStore();
  const { awardXP } = useGamificationStore();

  const handleComplete = async (taskId: string) => {
    if (!user) return;
    const xpEarned = await completeTask(user.uid, taskId);
    if (xpEarned > 0) {
      await awardXP(user.uid, xpEarned);
    }
  };

  const handleStatusChange = async (taskId: string, status: TaskStatus) => {
    if (!user) return;
    await updateTaskStatus(user.uid, taskId, status);
  };

  const handleDelete = async (taskId: string) => {
    if (!user) return;
    await removeTask(user.uid, taskId);
  };

  return (
    <Card glow className="flex h-full flex-col">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Swords size={16} className="text-neon-purple" />
          <CardTitle>Quest Board</CardTitle>
        </div>
        <span className="font-mono text-xs text-gray-500">{tasks.length} quests</span>
      </CardHeader>

      <CardContent className="flex-1 space-y-5 overflow-y-auto pr-1">
        {statusSections.map(({ status, label, icon: Icon, color }) => {
          const sectionTasks = tasks.filter((t) => t.status === status);
          if (sectionTasks.length === 0 && status !== 'today') return null;

          return (
            <div key={status}>
              <div className="mb-2 flex items-center gap-2">
                <Icon size={14} className={color} />
                <h4 className={`text-xs font-semibold uppercase tracking-wider ${color}`}>
                  {label}
                </h4>
                <span className="font-mono text-xs text-gray-600">({sectionTasks.length})</span>
              </div>

              <div className="space-y-1.5">
                <AnimatePresence>
                  {sectionTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onComplete={handleComplete}
                      onStatusChange={handleStatusChange}
                      onDelete={handleDelete}
                    />
                  ))}
                </AnimatePresence>

                {sectionTasks.length === 0 && status === 'today' && (
                  <p className="py-3 text-center text-xs italic text-gray-600">
                    No quests for today. Add one with "New Quest"!
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};
