import { z } from 'zod';
import { TimestampLikeSchema } from '../schemas/common.schema';

export const WidgetTypeSchema = z.enum([
  'quest-board',
  'level-xp',
  'system-log',
  'day-plan',
  'stats',
  'ai-console',
  'streak',
  'achievements',
]);
export type WidgetType = z.infer<typeof WidgetTypeSchema>;

export const WidgetPositionSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().min(1),
  h: z.number().int().min(1),
});
export type WidgetPosition = z.infer<typeof WidgetPositionSchema>;

export const WidgetConfigSchema = z.object({
  id: z.string().min(1),
  type: WidgetTypeSchema,
  enabled: z.boolean(),
  position: WidgetPositionSchema,
  config: z.record(z.unknown()),
});
export type WidgetConfig = z.infer<typeof WidgetConfigSchema>;

export const LayoutThemeSchema = z.enum(['default', 'solo', 'minimal', 'creator']);
export type LayoutTheme = z.infer<typeof LayoutThemeSchema>;

export const PresetCategorySchema = z.enum([
  'system',
  'focus',
  'creator',
  'planning',
  'health',
  'learning',
  'minimal',
]);
export type PresetCategory = z.infer<typeof PresetCategorySchema>;

export const PresetSeedSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(500),
  category: PresetCategorySchema,
  theme: LayoutThemeSchema,
  accentColor: z.string().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/),
  tags: z.array(z.string().min(1).max(40)).min(1).max(20),
  widgets: z.array(WidgetConfigSchema).min(1),
  gridCols: z.number().int().min(1).max(24),
  gridRowHeight: z.number().int().min(1).max(500),
});
export type PresetSeed = z.infer<typeof PresetSeedSchema>;

export const LayoutPresetSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  presetId: z.string().min(1).max(64).optional(),
  name: z.string().min(1).max(100),
  description: z.string().max(500),
  isDefault: z.boolean(),
  tags: z.array(z.string().min(1).max(40)).max(20),
  widgets: z.array(WidgetConfigSchema),
  gridCols: z.number().int().min(1).max(24),
  gridRowHeight: z.number().int().min(1).max(500),
  theme: LayoutThemeSchema,
  accentColor: z.string().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/),
  createdAt: TimestampLikeSchema,
  updatedAt: TimestampLikeSchema,
});
export type LayoutPreset = z.infer<typeof LayoutPresetSchema>;
