import { z } from 'zod';
import {
  CreateTaskInputSchema,
  TaskDifficultySchema,
  TaskStatusSchema,
  TimeBlockSchema,
} from './task.types';
import { WidgetPositionSchema, WidgetTypeSchema } from './layout.types';

export const ACTION_DSL_VERSION = '1.0.0' as const;
export const MAX_ACTION_OPERATIONS = 12;
export const MAX_DESTRUCTIVE_OPERATIONS = 3;
export const MAX_ACTION_REASON_LENGTH = 500;
export const MAX_ACTION_NOTE_LENGTH = 1000;
export const MAX_ACTION_TITLE_LENGTH = 240;
export const MAX_ACTION_ID_LENGTH = 64;

export const AIActionTypeSchema = z.enum([
  'createTask',
  'updateTask',
  'updateTaskStatus',
  'scheduleTask',
  'toggleWidget',
  'updateWidgetFrame',
  'setLayoutPreset',
  'deleteTask',
  'resetLayout',
  'clearAllData',
]);
export type AIActionType = z.infer<typeof AIActionTypeSchema>;

const ActionIdSchema = z.string().min(1).max(MAX_ACTION_ID_LENGTH);
const ActionReasonSchema = z.string().min(1).max(MAX_ACTION_REASON_LENGTH);

const SafeActionBaseSchema = z
  .object({
    id: ActionIdSchema,
    reason: ActionReasonSchema,
    requiresConfirmation: z.literal(false),
  })
  .strict();

const DestructiveActionBaseSchema = z
  .object({
    id: ActionIdSchema,
    reason: ActionReasonSchema,
    requiresConfirmation: z.literal(true),
  })
  .strict();

const UpdateTaskPatchSchema = z
  .object({
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(2000).optional(),
    difficulty: TaskDifficultySchema.optional(),
    estimateMinutes: z.number().int().min(0).max(1440).optional(),
    scheduledBlock: TimeBlockSchema.nullable().optional(),
    tags: z.array(z.string().min(1).max(50)).max(10).optional(),
    category: z.string().min(1).max(100).nullable().optional(),
    priority: z.number().int().min(1).max(5).optional(),
  })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, {
    message: 'updateTask requires at least one field to update',
  });

export const CreateTaskActionSchema = SafeActionBaseSchema.extend({
  type: z.literal('createTask'),
  payload: z
    .object({
      task: CreateTaskInputSchema,
    })
    .strict(),
});

export const UpdateTaskActionSchema = SafeActionBaseSchema.extend({
  type: z.literal('updateTask'),
  payload: z
    .object({
      taskId: z.string().min(1),
      updates: UpdateTaskPatchSchema,
    })
    .strict(),
});

export const UpdateTaskStatusActionSchema = SafeActionBaseSchema.extend({
  type: z.literal('updateTaskStatus'),
  payload: z
    .object({
      taskId: z.string().min(1),
      status: TaskStatusSchema,
    })
    .strict(),
});

export const ScheduleTaskActionSchema = SafeActionBaseSchema.extend({
  type: z.literal('scheduleTask'),
  payload: z
    .object({
      taskId: z.string().min(1),
      scheduledBlock: TimeBlockSchema,
    })
    .strict(),
});

export const ToggleWidgetActionSchema = SafeActionBaseSchema.extend({
  type: z.literal('toggleWidget'),
  payload: z
    .object({
      widgetType: WidgetTypeSchema,
      enabled: z.boolean(),
    })
    .strict(),
});

const WidgetFramePatchSchema = WidgetPositionSchema.partial()
  .strict()
  .refine((frame) => Object.keys(frame).length > 0, {
    message: 'updateWidgetFrame requires at least one frame field',
  });

export const UpdateWidgetFrameActionSchema = SafeActionBaseSchema.extend({
  type: z.literal('updateWidgetFrame'),
  payload: z
    .object({
      widgetType: WidgetTypeSchema,
      frame: WidgetFramePatchSchema.optional(),
      enabled: z.boolean().optional(),
    })
    .strict()
    .refine((payload) => payload.frame !== undefined || payload.enabled !== undefined, {
      message: 'updateWidgetFrame requires frame and/or enabled',
    }),
});

export const SetLayoutPresetActionSchema = SafeActionBaseSchema.extend({
  type: z.literal('setLayoutPreset'),
  payload: z
    .object({
      layoutId: z.string().min(1),
    })
    .strict(),
});

export const DeleteTaskActionSchema = DestructiveActionBaseSchema.extend({
  type: z.literal('deleteTask'),
  payload: z
    .object({
      taskId: z.string().min(1),
    })
    .strict(),
});

export const ResetLayoutActionSchema = DestructiveActionBaseSchema.extend({
  type: z.literal('resetLayout'),
  payload: z.object({}).strict(),
});

export const ClearAllDataActionSchema = DestructiveActionBaseSchema.extend({
  type: z.literal('clearAllData'),
  payload: z
    .object({
      scope: z.enum(['tasks', 'layout', 'all']),
    })
    .strict(),
});

export const AIActionSchema = z.discriminatedUnion('type', [
  CreateTaskActionSchema,
  UpdateTaskActionSchema,
  UpdateTaskStatusActionSchema,
  ScheduleTaskActionSchema,
  ToggleWidgetActionSchema,
  UpdateWidgetFrameActionSchema,
  SetLayoutPresetActionSchema,
  DeleteTaskActionSchema,
  ResetLayoutActionSchema,
  ClearAllDataActionSchema,
]);

export type AIAction = z.infer<typeof AIActionSchema>;

export const DestructiveActionTypeSchema = z.enum(['deleteTask', 'resetLayout', 'clearAllData']);
export type DestructiveActionType = z.infer<typeof DestructiveActionTypeSchema>;
export type DestructiveAIAction = Extract<AIAction, { type: DestructiveActionType }>;

export const AIActionPlanSchema = z
  .object({
    version: z.literal(ACTION_DSL_VERSION),
    title: z.string().min(1).max(MAX_ACTION_TITLE_LENGTH),
    rationale: z.string().min(1).max(MAX_ACTION_NOTE_LENGTH),
    operations: z.array(AIActionSchema).min(1).max(MAX_ACTION_OPERATIONS),
  })
  .strict()
  .superRefine((plan, ctx) => {
    const duplicateIds = new Set<string>();
    const seenIds = new Set<string>();
    let destructiveCount = 0;

    for (const action of plan.operations) {
      if (seenIds.has(action.id)) {
        duplicateIds.add(action.id);
      }
      seenIds.add(action.id);

      if (isDestructiveActionType(action.type)) {
        destructiveCount += 1;
      }
    }

    for (const duplicateId of duplicateIds) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `operation id '${duplicateId}' is duplicated`,
      });
    }

    if (destructiveCount > MAX_DESTRUCTIVE_OPERATIONS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `destructive operations exceed ${MAX_DESTRUCTIVE_OPERATIONS}`,
      });
    }

    const hasClearAllData = plan.operations.some((action) => action.type === 'clearAllData');
    if (hasClearAllData && plan.operations.length > 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'clearAllData must be the only operation in a plan',
      });
    }
  });

export type AIActionPlan = z.infer<typeof AIActionPlanSchema>;

export function isDestructiveActionType(
  actionType: AIActionType
): actionType is DestructiveActionType {
  return DestructiveActionTypeSchema.safeParse(actionType).success;
}

export function getDestructiveActions(plan: AIActionPlan): DestructiveAIAction[] {
  return plan.operations.filter((action): action is DestructiveAIAction =>
    isDestructiveActionType(action.type)
  );
}
