import { z } from 'zod';
import { TimestampLikeSchema } from '../schemas/common.schema';

export const TaskStatusSchema = z.enum([
  'backlog',
  'today',
  'in-progress',
  'completed',
  'archived',
]);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const TaskDifficultySchema = z.enum(['E', 'D', 'C', 'B', 'A', 'S']);
export type TaskDifficulty = z.infer<typeof TaskDifficultySchema>;

export const TimeBlockSchema = z.enum(['morning', 'afternoon', 'evening']);
export type TimeBlock = z.infer<typeof TimeBlockSchema>;

export const TaskSourceSchema = z.enum(['manual', 'ai', 'import']);
export type TaskSource = z.infer<typeof TaskSourceSchema>;

export const TaskSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  title: z.string().min(1).max(200),
  description: z.string().max(2000),
  status: TaskStatusSchema,
  difficulty: TaskDifficultySchema,
  xpReward: z.number().int().min(0).max(1000),
  estimateMinutes: z.number().int().min(0).max(1440),
  dueDate: TimestampLikeSchema.nullable(),
  scheduledBlock: TimeBlockSchema.nullable(),
  tags: z.array(z.string().min(1).max(50)).max(10),
  category: z.string().min(1).max(100).nullable(),
  priority: z.number().int().min(1).max(5),
  createdAt: TimestampLikeSchema,
  updatedAt: TimestampLikeSchema,
  completedAt: TimestampLikeSchema.nullable(),
  source: TaskSourceSchema,
});
export type Task = z.infer<typeof TaskSchema>;

export const CreateTaskInputSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  difficulty: TaskDifficultySchema,
  estimateMinutes: z.number().int().min(0).max(1440).optional(),
  scheduledBlock: TimeBlockSchema.nullable().optional(),
  tags: z.array(z.string().min(1).max(50)).max(10).optional(),
  category: z.string().min(1).max(100).nullable().optional(),
  priority: z.number().int().min(1).max(5).optional(),
});
export type CreateTaskInput = z.infer<typeof CreateTaskInputSchema>;
