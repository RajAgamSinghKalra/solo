export type WidgetType =
  | 'quest-board'
  | 'day-plan'
  | 'stats'
  | 'ai-console'
  | 'streak'
  | 'achievements';

export interface WidgetConfig {
  id: string;
  type: WidgetType;
  enabled: boolean;
  position: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
  config: Record<string, unknown>;
}

export interface LayoutPreset {
  id: string;
  userId: string;
  name: string;
  description: string;
  isDefault: boolean;
  tags: string[];
  widgets: WidgetConfig[];
  gridCols: number;
  gridRowHeight: number;
  theme: 'default' | 'solo' | 'minimal' | 'creator';
  accentColor: string;
  createdAt: unknown;
  updatedAt: unknown;
}
