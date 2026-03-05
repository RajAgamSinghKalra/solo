import { z } from 'zod';
import { TimestampLikeSchema } from '../schemas/common.schema';
import {
  AIActionPlanSchema,
  AIActionSchema,
  type AIAction,
  type AIActionPlan,
} from '../types/ai-action.types';
import { DayPlanSchema, type DayPlan } from '../types/dayplan.types';
import { EventSchema, type Event } from '../types/event.types';
import {
  LayoutPresetSchema,
  PresetSeedSchema,
  type LayoutPreset,
  type PresetSeed,
} from '../types/layout.types';
import {
  CreateTaskInputSchema,
  TaskSchema,
  type CreateTaskInput,
  type Task,
} from '../types/task.types';
import { UserProfileSchema, type UserProfile } from '../types/user.types';

export { TimestampLikeSchema };

export type ValidationSuccess<T> = {
  success: true;
  data: T;
};

export type ValidationFailure = {
  success: false;
  errors: string[];
};

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;

function formatZodErrors(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join('.') : 'root';
    return `${path}: ${issue.message}`;
  });
}

export function parseWithSchema<T>(schema: z.ZodType<T>, input: unknown): T {
  return schema.parse(input);
}

export function safeParseWithSchema<T>(schema: z.ZodType<T>, input: unknown): ValidationResult<T> {
  const result = schema.safeParse(input);
  if (result.success) {
    return { success: true, data: result.data };
  }

  return {
    success: false,
    errors: formatZodErrors(result.error),
  };
}

export function validateUserProfile(input: unknown): ValidationResult<UserProfile> {
  return safeParseWithSchema(UserProfileSchema, input);
}

export function validateTask(input: unknown): ValidationResult<Task> {
  return safeParseWithSchema(TaskSchema, input);
}

export function validateCreateTaskInput(input: unknown): ValidationResult<CreateTaskInput> {
  return safeParseWithSchema(CreateTaskInputSchema, input);
}

export function validateDayPlan(input: unknown): ValidationResult<DayPlan> {
  return safeParseWithSchema(DayPlanSchema, input);
}

export function validateLayoutPreset(input: unknown): ValidationResult<LayoutPreset> {
  return safeParseWithSchema(LayoutPresetSchema, input);
}

export function validatePresetSeed(input: unknown): ValidationResult<PresetSeed> {
  return safeParseWithSchema(PresetSeedSchema, input);
}

export function validateEvent(input: unknown): ValidationResult<Event> {
  return safeParseWithSchema(EventSchema, input);
}

export function validateAIAction(input: unknown): ValidationResult<AIAction> {
  return safeParseWithSchema(AIActionSchema, input);
}

export function validateAIActionPlan(input: unknown): ValidationResult<AIActionPlan> {
  return safeParseWithSchema(AIActionPlanSchema, input);
}

export function isUserProfile(input: unknown): input is UserProfile {
  return UserProfileSchema.safeParse(input).success;
}

export function isTask(input: unknown): input is Task {
  return TaskSchema.safeParse(input).success;
}

export function isDayPlan(input: unknown): input is DayPlan {
  return DayPlanSchema.safeParse(input).success;
}

export function isLayoutPreset(input: unknown): input is LayoutPreset {
  return LayoutPresetSchema.safeParse(input).success;
}

export function isPresetSeed(input: unknown): input is PresetSeed {
  return PresetSeedSchema.safeParse(input).success;
}

export function isEvent(input: unknown): input is Event {
  return EventSchema.safeParse(input).success;
}

export function isAIAction(input: unknown): input is AIAction {
  return AIActionSchema.safeParse(input).success;
}

export function isAIActionPlan(input: unknown): input is AIActionPlan {
  return AIActionPlanSchema.safeParse(input).success;
}
