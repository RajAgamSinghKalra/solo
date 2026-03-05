import { z } from 'zod';
import { DEFAULT_WIDGETS } from '../constants/defaults';
import type { Task } from '../types/task.types';
import {
  isAIAction,
  isAIActionPlan,
  isDayPlan,
  isEvent,
  isLayoutPreset,
  isPresetSeed,
  isTask,
  isUserProfile,
  parseWithSchema,
  safeParseWithSchema,
  validateAIAction,
  validateAIActionPlan,
  validateCreateTaskInput,
  validateDayPlan,
  validateEvent,
  validateLayoutPreset,
  validatePresetSeed,
  validateTask,
  validateUserProfile,
} from './helpers';

const NOW = new Date('2026-03-05T00:00:00.000Z');

function buildTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    userId: 'user-1',
    title: 'Write integration tests',
    description: 'Cover store and schema behavior',
    status: 'today',
    difficulty: 'C',
    xpReward: 35,
    estimateMinutes: 45,
    dueDate: null,
    scheduledBlock: 'morning',
    tags: ['testing'],
    category: 'engineering',
    priority: 3,
    createdAt: NOW,
    updatedAt: NOW,
    completedAt: null,
    source: 'manual',
    ...overrides,
  };
}

describe('validation helpers', () => {
  it('parses input with parseWithSchema', () => {
    const schema = z.object({ name: z.string().min(1) });
    const parsed = parseWithSchema(schema, { name: 'Solo' });
    expect(parsed).toEqual({ name: 'Solo' });
  });

  it('returns formatted errors from safeParseWithSchema', () => {
    const schema = z.object({ count: z.number().int().min(1) });
    const result = safeParseWithSchema(schema, { count: 0 });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors[0]).toContain('count');
    }
  });

  it('validates and narrows task payloads', () => {
    const validTask = buildTask();
    const validation = validateTask(validTask);
    expect(validation.success).toBe(true);
    expect(isTask(validTask)).toBe(true);

    const invalidTask = buildTask({ difficulty: 'X' as Task['difficulty'] });
    expect(validateTask(invalidTask).success).toBe(false);
    expect(isTask(invalidTask)).toBe(false);
  });

  it('validates AI action plans via helper wrapper', () => {
    const action = {
      id: 'op-1',
      type: 'createTask',
      reason: 'Create one task',
      requiresConfirmation: false,
      payload: {
        task: {
          title: 'Draft tests',
          difficulty: 'D',
        },
      },
    };

    const plan = {
      version: '1.0.0',
      title: 'Small plan',
      rationale: 'Unit-test helper validation',
      operations: [action],
    };

    const userProfile = {
      uid: 'user-1',
      email: 'solo@example.com',
      displayName: 'Solo Hunter',
      photoURL: null,
      createdAt: NOW,
      lastLoginAt: NOW,
      level: 1,
      totalXP: 0,
      currentXP: 0,
      streakDays: 0,
      longestStreak: 0,
      theme: 'dark',
      defaultPresetId: null,
      notificationsEnabled: true,
      offlineModeEnabled: false,
    };

    const dayPlan = {
      id: '2026-03-05',
      userId: 'user-1',
      date: NOW,
      taskIds: ['task-1'],
      blocks: {
        morning: ['task-1'],
        afternoon: [],
        evening: [],
      },
      aiGenerated: false,
      aiPrompt: null,
      totalTasks: 1,
      completedTasks: 0,
      totalXP: 35,
      earnedXP: 0,
      createdAt: NOW,
      updatedAt: NOW,
    };

    const layoutPreset = {
      id: 'layout-1',
      userId: 'user-1',
      name: 'Main',
      description: 'Default HUD',
      isDefault: true,
      tags: ['seed'],
      widgets: DEFAULT_WIDGETS,
      gridCols: 12,
      gridRowHeight: 86,
      theme: 'solo',
      accentColor: '#7c3aed',
      createdAt: NOW,
      updatedAt: NOW,
    };

    const presetSeed = {
      id: 'seed-1',
      name: 'Seed',
      description: 'Preset seed for test',
      category: 'system',
      theme: 'solo',
      accentColor: '#7c3aed',
      tags: ['seed'],
      widgets: DEFAULT_WIDGETS,
      gridCols: 12,
      gridRowHeight: 86,
    };

    const event = {
      id: 'event-1',
      userId: 'user-1',
      type: 'task_completed',
      timestamp: NOW,
      data: { taskId: 'task-1' },
      source: 'system',
    };

    expect(validateUserProfile(userProfile).success).toBe(true);
    expect(isUserProfile(userProfile)).toBe(true);

    expect(validateCreateTaskInput({ title: 'Small quest', difficulty: 'E' }).success).toBe(true);
    expect(validateDayPlan(dayPlan).success).toBe(true);
    expect(isDayPlan(dayPlan)).toBe(true);

    expect(validateLayoutPreset(layoutPreset).success).toBe(true);
    expect(isLayoutPreset(layoutPreset)).toBe(true);
    expect(validatePresetSeed(presetSeed).success).toBe(true);
    expect(isPresetSeed(presetSeed)).toBe(true);

    expect(validateEvent(event).success).toBe(true);
    expect(isEvent(event)).toBe(true);

    expect(validateAIAction(action).success).toBe(true);
    expect(isAIAction(action)).toBe(true);
    expect(validateAIActionPlan(plan).success).toBe(true);
    expect(isAIActionPlan(plan)).toBe(true);
  });
});
