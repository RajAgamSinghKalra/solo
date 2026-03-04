import React from 'react';
import { Calendar, Sunrise, Sun, Moon } from 'lucide-react';
import { useTaskStore } from '@/stores/taskStore';
import { Card, CardHeader, CardTitle, CardContent } from '@ui/components/Card';
import { DifficultyBadge } from '@ui/components/Badge';
import { TIME_BLOCKS } from '@shared/constants/gamification';

export const DayPlanWidget: React.FC = () => {
  const { tasks } = useTaskStore();

  const todayTasks = tasks.filter((t) => t.status === 'today' || t.status === 'in-progress');

  const blockIcons = {
    morning: Sunrise,
    afternoon: Sun,
    evening: Moon,
  };

  const getTasksForBlock = (block: string) => {
    return todayTasks.filter((t) => t.scheduledBlock === block);
  };

  const unscheduled = todayTasks.filter((t) => !t.scheduledBlock);

  return (
    <Card glow className="flex h-full flex-col">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Calendar size={16} className="text-neon-cyan" />
          <CardTitle>Today's Plan</CardTitle>
        </div>
        <span className="font-mono text-xs text-gray-500">{todayTasks.length} quests</span>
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
                <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  {blockInfo.label}
                </span>
                <span className="font-mono text-[10px] text-gray-600">
                  {blockInfo.start} - {blockInfo.end}
                </span>
              </div>

              {blockTasks.length > 0 ? (
                <div className="ml-5 space-y-1">
                  {blockTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center gap-2 rounded-lg bg-white/[0.02] px-2 py-1.5 transition-colors hover:bg-white/[0.04]"
                    >
                      <DifficultyBadge difficulty={task.difficulty} />
                      <span className="flex-1 truncate text-sm text-gray-300">{task.title}</span>
                      <span className="font-mono text-[10px] text-gray-600">
                        {task.estimateMinutes}m
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="ml-5 text-xs italic text-gray-700">No quests scheduled</p>
              )}
            </div>
          );
        })}

        {/* Unscheduled tasks */}
        {unscheduled.length > 0 && (
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                Unscheduled
              </span>
            </div>
            <div className="ml-5 space-y-1">
              {unscheduled.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center gap-2 rounded-lg bg-white/[0.02] px-2 py-1.5"
                >
                  <DifficultyBadge difficulty={task.difficulty} />
                  <span className="flex-1 truncate text-sm text-gray-400">{task.title}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
