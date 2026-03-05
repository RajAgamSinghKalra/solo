import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Sunrise, Sun, Moon } from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import { useTaskStore } from '@/stores/taskStore';
import { useAuthStore } from '@/stores/authStore';
import { dayRepository } from '@/lib/repositories/dayRepository';
import { Card, CardHeader, CardTitle, CardContent } from '@ui/components/Card';
import { DifficultyBadge } from '@ui/components/Badge';
import { TIME_BLOCKS } from '@shared/constants/gamification';
import type { DayPlan } from '@shared/types/dayplan.types';

export const DayPlanWidget: React.FC = () => {
  const { user } = useAuthStore();
  const { tasks } = useTaskStore();
  const [activeDayPlan, setActiveDayPlan] = useState<DayPlan | null>(null);

  useEffect(() => {
    if (!user) {
      setActiveDayPlan(null);
      return;
    }

    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    return dayRepository.subscribe(
      user.uid,
      (plans) => {
        setActiveDayPlan(plans[0] ?? null);
      },
      {
        fromDate: Timestamp.fromDate(startOfDay),
        toDate: Timestamp.fromDate(endOfDay),
        orderByDate: 'desc',
        limit: 1,
      }
    );
  }, [user]);

  const tasksById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);

  const todayTasks = useMemo(() => {
    if (activeDayPlan && activeDayPlan.taskIds.length > 0) {
      return activeDayPlan.taskIds
        .map((taskId) => tasksById.get(taskId))
        .filter((task): task is NonNullable<typeof task> => Boolean(task));
    }

    return tasks.filter((task) => task.status === 'today' || task.status === 'in-progress');
  }, [activeDayPlan, tasks, tasksById]);

  const blockIcons = {
    morning: Sunrise,
    afternoon: Sun,
    evening: Moon,
  };

  const getTasksForBlock = (block: keyof typeof TIME_BLOCKS) => {
    if (activeDayPlan) {
      return activeDayPlan.blocks[block]
        .map((taskId) => tasksById.get(taskId))
        .filter((task): task is NonNullable<typeof task> => Boolean(task));
    }

    return todayTasks.filter((task) => task.scheduledBlock === block);
  };

  const scheduledTaskIds = new Set(
    activeDayPlan
      ? [
          ...activeDayPlan.blocks.morning,
          ...activeDayPlan.blocks.afternoon,
          ...activeDayPlan.blocks.evening,
        ]
      : todayTasks.filter((task) => task.scheduledBlock).map((task) => task.id)
  );

  const unscheduled = todayTasks.filter((task) => !scheduledTaskIds.has(task.id));

  return (
    <Card glow className="flex h-full flex-col">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Calendar size={16} className="text-accent-secondary" />
          <CardTitle>Today's Plan</CardTitle>
        </div>
        <span className="text-text-dim font-mono text-xs">{todayTasks.length} quests</span>
      </CardHeader>

      <CardContent className="flex-1 space-y-4 overflow-y-auto">
        {(Object.keys(TIME_BLOCKS) as Array<keyof typeof TIME_BLOCKS>).map((block) => {
          const Icon = blockIcons[block];
          const blockTasks = getTasksForBlock(block);
          const blockInfo = TIME_BLOCKS[block];

          return (
            <div key={block}>
              <div className="mb-2 flex items-center gap-2">
                <Icon size={14} className="text-gray-400" />
                <span className="text-text-muted text-xs font-semibold uppercase tracking-[0.08em]">
                  {blockInfo.label}
                </span>
                <span className="text-text-dim font-mono text-[10px]">
                  {blockInfo.start} - {blockInfo.end}
                </span>
              </div>

              {blockTasks.length > 0 ? (
                <div className="ml-5 space-y-1">
                  {blockTasks.map((task) => (
                    <div
                      key={task.id}
                      className="border-border-subtle/60 bg-bg-elevated/50 hover:bg-bg-elevated/65 flex items-center gap-2 rounded-lg border px-2 py-1.5 transition-colors"
                    >
                      <DifficultyBadge difficulty={task.difficulty} />
                      <span className="text-text-secondary flex-1 truncate text-sm">
                        {task.title}
                      </span>
                      <span className="text-text-dim font-mono text-[10px]">
                        {task.estimateMinutes}m
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-text-dim ml-5 text-xs italic">No quests scheduled</p>
              )}
            </div>
          );
        })}

        {/* Unscheduled tasks */}
        {unscheduled.length > 0 && (
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="text-text-muted text-xs font-semibold uppercase tracking-[0.08em]">
                Unscheduled
              </span>
            </div>
            <div className="ml-5 space-y-1">
              {unscheduled.map((task) => (
                <div
                  key={task.id}
                  className="border-border-subtle/60 bg-bg-elevated/45 flex items-center gap-2 rounded-lg border px-2 py-1.5"
                >
                  <DifficultyBadge difficulty={task.difficulty} />
                  <span className="text-text-muted flex-1 truncate text-sm">{task.title}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
