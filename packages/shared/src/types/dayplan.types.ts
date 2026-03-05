import { z } from 'zod';
import { TimestampLikeSchema } from '../schemas/common.schema';

export const DayPlanBlocksSchema = z.object({
  morning: z.array(z.string().min(1)),
  afternoon: z.array(z.string().min(1)),
  evening: z.array(z.string().min(1)),
});
export type DayPlanBlocks = z.infer<typeof DayPlanBlocksSchema>;

export const DayPlanSchema = z.object({
  id: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  userId: z.string().min(1),
  date: TimestampLikeSchema,
  taskIds: z.array(z.string().min(1)),
  blocks: DayPlanBlocksSchema,
  aiGenerated: z.boolean(),
  aiPrompt: z.string().max(4000).nullable(),
  totalTasks: z.number().int().min(0),
  completedTasks: z.number().int().min(0),
  totalXP: z.number().int().min(0),
  earnedXP: z.number().int().min(0),
  createdAt: TimestampLikeSchema,
  updatedAt: TimestampLikeSchema,
});
export type DayPlan = z.infer<typeof DayPlanSchema>;
