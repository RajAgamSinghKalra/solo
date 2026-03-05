import { PresetSeedSchema, type PresetSeed, type WidgetConfig } from '../types/layout.types';

/** Default Solo HUD layout */
export const DEFAULT_WIDGETS: WidgetConfig[] = [
  {
    id: 'quest-board',
    type: 'quest-board',
    enabled: true,
    position: { x: 0, y: 0, w: 7, h: 5 },
    config: {},
  },
  {
    id: 'level-xp',
    type: 'level-xp',
    enabled: true,
    position: { x: 7, y: 0, w: 5, h: 2 },
    config: {},
  },
  {
    id: 'streak',
    type: 'streak',
    enabled: true,
    position: { x: 7, y: 2, w: 5, h: 2 },
    config: {},
  },
  {
    id: 'stats',
    type: 'stats',
    enabled: true,
    position: { x: 7, y: 4, w: 5, h: 2 },
    config: {},
  },
  {
    id: 'ai-console',
    type: 'ai-console',
    enabled: true,
    position: { x: 0, y: 5, w: 7, h: 4 },
    config: {},
  },
  {
    id: 'achievements',
    type: 'achievements',
    enabled: true,
    position: { x: 7, y: 6, w: 5, h: 3 },
    config: {},
  },
  {
    id: 'system-log',
    type: 'system-log',
    enabled: false,
    position: { x: 0, y: 9, w: 12, h: 3 },
    config: {},
  },
];

type WidgetId =
  | 'quest-board'
  | 'level-xp'
  | 'streak'
  | 'stats'
  | 'ai-console'
  | 'achievements'
  | 'system-log';

type WidgetPresetOverride = Partial<Pick<WidgetConfig, 'enabled' | 'position' | 'config'>>;

const BASE_WIDGETS_BY_ID: Record<WidgetId, WidgetConfig> = DEFAULT_WIDGETS.reduce(
  (acc, widget) => {
    acc[widget.id as WidgetId] = widget;
    return acc;
  },
  {} as Record<WidgetId, WidgetConfig>
);

const PRESET_WIDGET_ORDER: WidgetId[] = [
  'quest-board',
  'level-xp',
  'streak',
  'stats',
  'ai-console',
  'achievements',
  'system-log',
];

function buildPresetWidgets(
  overrides: Partial<Record<WidgetId, WidgetPresetOverride>>
): WidgetConfig[] {
  return PRESET_WIDGET_ORDER.map((widgetId) => {
    const base = BASE_WIDGETS_BY_ID[widgetId];
    const override = overrides[widgetId];

    return {
      ...base,
      enabled: override?.enabled ?? base.enabled,
      position: {
        ...base.position,
        ...(override?.position ?? {}),
      },
      config: {
        ...base.config,
        ...(override?.config ?? {}),
      },
    };
  });
}

export const PRESET_SEED_TAG_PREFIX = 'seed:';

const PRESET_SEEDS_RAW: PresetSeed[] = [
  {
    id: 'solo-hud',
    name: 'Solo HUD',
    description: 'Balanced command center for quests, progression, and AI assistance.',
    category: 'system',
    theme: 'solo',
    accentColor: '#7c3aed',
    tags: ['seed', 'system', 'default'],
    widgets: buildPresetWidgets({}),
    gridCols: 12,
    gridRowHeight: 86,
  },
  {
    id: 'deep-work',
    name: 'Deep Work',
    description: 'Large execution lanes with minimal distraction widgets.',
    category: 'focus',
    theme: 'minimal',
    accentColor: '#06b6d4',
    tags: ['seed', 'focus', 'execution'],
    widgets: buildPresetWidgets({
      'quest-board': { position: { x: 0, y: 0, w: 8, h: 6 } },
      'ai-console': { position: { x: 0, y: 6, w: 8, h: 4 } },
      'level-xp': { position: { x: 8, y: 0, w: 4, h: 2 } },
      streak: { position: { x: 8, y: 2, w: 4, h: 2 } },
      stats: { enabled: false, position: { x: 8, y: 4, w: 4, h: 2 } },
      achievements: { enabled: false, position: { x: 8, y: 6, w: 4, h: 2 } },
      'system-log': { enabled: true, position: { x: 8, y: 8, w: 4, h: 2 } },
    }),
    gridCols: 12,
    gridRowHeight: 86,
  },
  {
    id: 'creator-studio',
    name: 'Creator Studio',
    description: 'AI-first layout for drafting, review, and shipping creative output.',
    category: 'creator',
    theme: 'creator',
    accentColor: '#ec4899',
    tags: ['seed', 'creator', 'content'],
    widgets: buildPresetWidgets({
      'ai-console': { position: { x: 0, y: 0, w: 8, h: 6 } },
      'quest-board': { position: { x: 0, y: 6, w: 8, h: 4 } },
      'level-xp': { position: { x: 8, y: 0, w: 4, h: 2 } },
      streak: { enabled: false, position: { x: 8, y: 2, w: 4, h: 2 } },
      stats: { position: { x: 8, y: 2, w: 4, h: 2 } },
      achievements: { position: { x: 8, y: 4, w: 4, h: 3 } },
      'system-log': { enabled: true, position: { x: 8, y: 7, w: 4, h: 3 } },
    }),
    gridCols: 12,
    gridRowHeight: 86,
  },
  {
    id: 'focus-sprint',
    name: 'Focus Sprint',
    description: 'Short-session setup with hard focus on today lane and progress pulse.',
    category: 'focus',
    theme: 'minimal',
    accentColor: '#14b8a6',
    tags: ['seed', 'focus', 'sprint'],
    widgets: buildPresetWidgets({
      'quest-board': { position: { x: 0, y: 0, w: 9, h: 6 } },
      'ai-console': { enabled: false, position: { x: 0, y: 6, w: 9, h: 3 } },
      'level-xp': { position: { x: 9, y: 0, w: 3, h: 2 } },
      streak: { position: { x: 9, y: 2, w: 3, h: 2 } },
      stats: { position: { x: 9, y: 4, w: 3, h: 2 } },
      achievements: { enabled: false, position: { x: 9, y: 6, w: 3, h: 2 } },
      'system-log': { enabled: true, position: { x: 0, y: 9, w: 12, h: 2 } },
    }),
    gridCols: 12,
    gridRowHeight: 86,
  },
  {
    id: 'weekly-planning',
    name: 'Weekly Planning',
    description: 'Planning-heavy arrangement prioritizing visibility and adjustments.',
    category: 'planning',
    theme: 'default',
    accentColor: '#3b82f6',
    tags: ['seed', 'planning', 'weekly'],
    widgets: buildPresetWidgets({
      'quest-board': { position: { x: 0, y: 0, w: 6, h: 6 } },
      'ai-console': { position: { x: 6, y: 0, w: 6, h: 4 } },
      stats: { position: { x: 6, y: 4, w: 3, h: 2 } },
      streak: { position: { x: 9, y: 4, w: 3, h: 2 } },
      'level-xp': { enabled: false, position: { x: 9, y: 0, w: 3, h: 2 } },
      achievements: { enabled: true, position: { x: 0, y: 6, w: 6, h: 3 } },
      'system-log': { enabled: true, position: { x: 6, y: 6, w: 6, h: 3 } },
    }),
    gridCols: 12,
    gridRowHeight: 86,
  },
  {
    id: 'review-retro',
    name: 'Review & Retro',
    description: 'Post-cycle review view centered on metrics, logs, and improvements.',
    category: 'planning',
    theme: 'default',
    accentColor: '#f59e0b',
    tags: ['seed', 'review', 'retrospective'],
    widgets: buildPresetWidgets({
      stats: { position: { x: 0, y: 0, w: 4, h: 3 } },
      achievements: { position: { x: 4, y: 0, w: 4, h: 3 } },
      'level-xp': { position: { x: 8, y: 0, w: 4, h: 2 } },
      streak: { position: { x: 8, y: 2, w: 4, h: 2 } },
      'quest-board': { position: { x: 0, y: 3, w: 8, h: 6 } },
      'ai-console': { enabled: false, position: { x: 8, y: 4, w: 4, h: 5 } },
      'system-log': { enabled: true, position: { x: 0, y: 9, w: 12, h: 3 } },
    }),
    gridCols: 12,
    gridRowHeight: 86,
  },
  {
    id: 'learning-lab',
    name: 'Learning Lab',
    description: 'Structured learning workflow with reflection and assisted iteration.',
    category: 'learning',
    theme: 'creator',
    accentColor: '#8b5cf6',
    tags: ['seed', 'learning', 'study'],
    widgets: buildPresetWidgets({
      'quest-board': { position: { x: 0, y: 0, w: 7, h: 5 } },
      'ai-console': { position: { x: 0, y: 5, w: 7, h: 5 } },
      stats: { position: { x: 7, y: 0, w: 5, h: 2 } },
      streak: { position: { x: 7, y: 2, w: 5, h: 2 } },
      achievements: { position: { x: 7, y: 4, w: 5, h: 3 } },
      'level-xp': { position: { x: 7, y: 7, w: 5, h: 2 } },
      'system-log': { enabled: false, position: { x: 0, y: 10, w: 12, h: 2 } },
    }),
    gridCols: 12,
    gridRowHeight: 86,
  },
  {
    id: 'health-habit',
    name: 'Health & Habit',
    description: 'Routine-driven view focused on streaks, consistency, and quick logging.',
    category: 'health',
    theme: 'minimal',
    accentColor: '#10b981',
    tags: ['seed', 'health', 'habit'],
    widgets: buildPresetWidgets({
      streak: { position: { x: 0, y: 0, w: 6, h: 3 } },
      stats: { position: { x: 6, y: 0, w: 6, h: 3 } },
      'quest-board': { position: { x: 0, y: 3, w: 8, h: 6 } },
      achievements: { position: { x: 8, y: 3, w: 4, h: 3 } },
      'ai-console': { enabled: false, position: { x: 8, y: 6, w: 4, h: 3 } },
      'level-xp': { position: { x: 0, y: 9, w: 6, h: 2 } },
      'system-log': { enabled: true, position: { x: 6, y: 9, w: 6, h: 2 } },
    }),
    gridCols: 12,
    gridRowHeight: 86,
  },
  {
    id: 'minimal-terminal',
    name: 'Minimal Terminal',
    description: 'Lean console with only core execution and planning surfaces.',
    category: 'minimal',
    theme: 'minimal',
    accentColor: '#38bdf8',
    tags: ['seed', 'minimal', 'terminal'],
    widgets: buildPresetWidgets({
      'quest-board': { position: { x: 0, y: 0, w: 8, h: 7 } },
      'ai-console': { position: { x: 8, y: 0, w: 4, h: 7 } },
      'level-xp': { enabled: false, position: { x: 0, y: 7, w: 4, h: 2 } },
      streak: { enabled: false, position: { x: 4, y: 7, w: 4, h: 2 } },
      stats: { enabled: true, position: { x: 8, y: 7, w: 4, h: 2 } },
      achievements: { enabled: false, position: { x: 0, y: 9, w: 4, h: 2 } },
      'system-log': { enabled: true, position: { x: 0, y: 9, w: 12, h: 2 } },
    }),
    gridCols: 12,
    gridRowHeight: 86,
  },
  {
    id: 'ai-ops-center',
    name: 'AI Ops Center',
    description: 'Operational setup for AI planning, previews, and sync diagnostics.',
    category: 'system',
    theme: 'solo',
    accentColor: '#a855f7',
    tags: ['seed', 'ai', 'operations'],
    widgets: buildPresetWidgets({
      'ai-console': { position: { x: 0, y: 0, w: 8, h: 6 } },
      'system-log': { enabled: true, position: { x: 0, y: 6, w: 8, h: 4 } },
      'quest-board': { position: { x: 8, y: 0, w: 4, h: 6 } },
      stats: { position: { x: 8, y: 6, w: 4, h: 2 } },
      streak: { position: { x: 8, y: 8, w: 4, h: 2 } },
      'level-xp': { enabled: false, position: { x: 8, y: 10, w: 4, h: 2 } },
      achievements: { enabled: false, position: { x: 0, y: 10, w: 8, h: 2 } },
    }),
    gridCols: 12,
    gridRowHeight: 86,
  },
  {
    id: 'project-commander',
    name: 'Project Commander',
    description: 'Multi-stream project control with balanced tactical and strategic widgets.',
    category: 'planning',
    theme: 'default',
    accentColor: '#14b8a6',
    tags: ['seed', 'project', 'command'],
    widgets: buildPresetWidgets({
      'quest-board': { position: { x: 0, y: 0, w: 8, h: 6 } },
      stats: { position: { x: 8, y: 0, w: 4, h: 2 } },
      'level-xp': { position: { x: 8, y: 2, w: 4, h: 2 } },
      streak: { position: { x: 8, y: 4, w: 4, h: 2 } },
      'ai-console': { position: { x: 0, y: 6, w: 6, h: 4 } },
      achievements: { position: { x: 6, y: 6, w: 6, h: 4 } },
      'system-log': { enabled: true, position: { x: 0, y: 10, w: 12, h: 2 } },
    }),
    gridCols: 12,
    gridRowHeight: 86,
  },
  {
    id: 'night-owl',
    name: 'Night Owl',
    description: 'Low-noise evening workflow with compact telemetry and large action surface.',
    category: 'focus',
    theme: 'solo',
    accentColor: '#6366f1',
    tags: ['seed', 'focus', 'night'],
    widgets: buildPresetWidgets({
      'ai-console': { position: { x: 0, y: 0, w: 9, h: 5 } },
      'quest-board': { position: { x: 0, y: 5, w: 9, h: 5 } },
      stats: { position: { x: 9, y: 0, w: 3, h: 2 } },
      streak: { position: { x: 9, y: 2, w: 3, h: 2 } },
      'level-xp': { position: { x: 9, y: 4, w: 3, h: 2 } },
      achievements: { enabled: false, position: { x: 9, y: 6, w: 3, h: 2 } },
      'system-log': { enabled: true, position: { x: 9, y: 8, w: 3, h: 2 } },
    }),
    gridCols: 12,
    gridRowHeight: 86,
  },
];

export const PRESET_SEEDS: PresetSeed[] = PRESET_SEEDS_RAW.map((preset) =>
  PresetSeedSchema.parse(preset)
);

export const PRESET_SEED_MAP = PRESET_SEEDS.reduce<Record<string, PresetSeed>>((acc, preset) => {
  acc[preset.id] = preset;
  return acc;
}, {});

export function getPresetSeedById(presetId: string): PresetSeed | undefined {
  return PRESET_SEED_MAP[presetId];
}

export const PRESET_SEED_COUNT = PRESET_SEEDS.length;
