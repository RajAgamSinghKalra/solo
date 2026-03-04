import type { WidgetConfig } from '../types/layout.types';

/** Default Solo HUD layout */
export const DEFAULT_WIDGETS: WidgetConfig[] = [
  {
    id: 'quest-board',
    type: 'quest-board',
    enabled: true,
    position: { x: 0, y: 0, w: 6, h: 4 },
    config: {},
  },
  {
    id: 'day-plan',
    type: 'day-plan',
    enabled: true,
    position: { x: 6, y: 0, w: 6, h: 4 },
    config: {},
  },
  {
    id: 'stats',
    type: 'stats',
    enabled: true,
    position: { x: 0, y: 4, w: 4, h: 3 },
    config: {},
  },
  {
    id: 'ai-console',
    type: 'ai-console',
    enabled: true,
    position: { x: 4, y: 4, w: 8, h: 3 },
    config: {},
  },
];

/** Layout presets */
export const PRESET_CONFIGS = {
  solo: {
    name: 'Solo HUD',
    description: 'Inspired by the Solo Leveling system interface',
    theme: 'solo' as const,
    accentColor: '#7c3aed',
  },
  minimal: {
    name: 'Minimal Terminal',
    description: 'Clean, focused terminal aesthetic',
    theme: 'minimal' as const,
    accentColor: '#00d4ff',
  },
  creator: {
    name: 'Creator Studio',
    description: 'Optimized for creative workflows',
    theme: 'creator' as const,
    accentColor: '#ec4899',
  },
} as const;
