import React from 'react';
import type { WidgetConfig, WidgetType } from '@shared/types/layout.types';
import { QuestBoard } from '@/components/widgets/QuestBoard';
import { LevelXPWidget } from '@/components/widgets/LevelXPWidget';
import { StreakWidget } from '@/components/widgets/StreakWidget';
import { StatsWidget } from '@/components/widgets/StatsWidget';
import { AchievementsWidget } from '@/components/widgets/AchievementsWidget';
import { AiConsoleWidget } from '@/components/widgets/AiConsoleWidget';
import { SystemLogWidget } from '@/components/widgets/SystemLogWidget';

export interface WidgetDefinition {
  id: string;
  type: WidgetType;
  title: string;
  description: string;
  component: React.ComponentType;
  minW: number;
  minH: number;
  defaultPosition: WidgetConfig['position'];
  enabledByDefault: boolean;
}

const builtInDefinitions: WidgetDefinition[] = [
  {
    id: 'quest-board',
    type: 'quest-board',
    title: 'Quest Board',
    description: 'Prioritized task lanes for today, backlog, progress, and completion.',
    component: QuestBoard,
    minW: 4,
    minH: 4,
    defaultPosition: { x: 0, y: 0, w: 7, h: 5 },
    enabledByDefault: true,
  },
  {
    id: 'level-xp',
    type: 'level-xp',
    title: 'Level & XP',
    description: 'Current level, XP progression, and gain feedback.',
    component: LevelXPWidget,
    minW: 3,
    minH: 2,
    defaultPosition: { x: 7, y: 0, w: 5, h: 2 },
    enabledByDefault: true,
  },
  {
    id: 'streak',
    type: 'streak',
    title: 'Streak',
    description: 'Consistency tracking, longest run, and multiplier.',
    component: StreakWidget,
    minW: 3,
    minH: 2,
    defaultPosition: { x: 7, y: 2, w: 5, h: 2 },
    enabledByDefault: true,
  },
  {
    id: 'stats',
    type: 'stats',
    title: 'Stats Overview',
    description: 'Live summary of completions, active tasks, and pace.',
    component: StatsWidget,
    minW: 3,
    minH: 2,
    defaultPosition: { x: 7, y: 4, w: 5, h: 2 },
    enabledByDefault: true,
  },
  {
    id: 'ai-console',
    type: 'ai-console',
    title: 'AI Console',
    description: 'Interactive assistant and command panel.',
    component: AiConsoleWidget,
    minW: 4,
    minH: 3,
    defaultPosition: { x: 0, y: 5, w: 7, h: 4 },
    enabledByDefault: true,
  },
  {
    id: 'achievements',
    type: 'achievements',
    title: 'Achievements',
    description: 'Unlock milestones from XP, streak, and completed quests.',
    component: AchievementsWidget,
    minW: 3,
    minH: 3,
    defaultPosition: { x: 7, y: 6, w: 5, h: 3 },
    enabledByDefault: true,
  },
  {
    id: 'system-log',
    type: 'system-log',
    title: 'System Log',
    description: 'Live synchronization and event stream.',
    component: SystemLogWidget,
    minW: 4,
    minH: 3,
    defaultPosition: { x: 0, y: 9, w: 12, h: 3 },
    enabledByDefault: false,
  },
];

const widgetRegistry = builtInDefinitions.reduce<Record<string, WidgetDefinition>>(
  (registry, definition) => {
    registry[definition.id] = definition;
    return registry;
  },
  {}
);

export const builtInWidgets = builtInDefinitions.map((definition) => definition.id);

export function createDefaultWidgetConfigs(): WidgetConfig[] {
  return builtInDefinitions.map((definition) => ({
    id: definition.id,
    type: definition.type,
    enabled: definition.enabledByDefault,
    position: { ...definition.defaultPosition },
    config: {},
  }));
}

export function getWidgetDefinition(widgetId: string): WidgetDefinition | undefined {
  return widgetRegistry[widgetId];
}
