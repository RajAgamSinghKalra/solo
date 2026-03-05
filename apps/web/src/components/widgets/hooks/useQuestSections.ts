import { useMemo, type ElementType } from 'react';
import { CheckCircle, Inbox, Loader, Sun } from 'lucide-react';
import type { Task, TaskStatus } from '@shared/types/task.types';

interface QuestSectionDefinition {
  status: TaskStatus;
  label: string;
  icon: ElementType;
  color: string;
}

export interface QuestSection extends QuestSectionDefinition {
  tasks: Task[];
  shouldRender: boolean;
}

const STATUS_SECTIONS: QuestSectionDefinition[] = [
  { status: 'today', label: 'Today', icon: Sun, color: 'text-neon-blue' },
  { status: 'in-progress', label: 'In Progress', icon: Loader, color: 'text-neon-amber' },
  { status: 'completed', label: 'Completed', icon: CheckCircle, color: 'text-neon-green' },
  { status: 'backlog', label: 'Backlog', icon: Inbox, color: 'text-gray-500' },
];

export function useQuestSections(tasks: Task[]): QuestSection[] {
  return useMemo(
    () =>
      STATUS_SECTIONS.map((section) => {
        const sectionTasks = tasks.filter((task) => task.status === section.status);
        return {
          ...section,
          tasks: sectionTasks,
          shouldRender: section.status === 'today' || sectionTasks.length > 0,
        };
      }),
    [tasks]
  );
}
