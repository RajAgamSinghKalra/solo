import {
  AIActionPlanSchema,
  MAX_DESTRUCTIVE_OPERATIONS,
  getDestructiveActions,
  isDestructiveActionType,
} from './ai-action.types';

function buildCreateTaskAction(id: string) {
  return {
    id,
    type: 'createTask' as const,
    reason: 'Create a focused task',
    requiresConfirmation: false as const,
    payload: {
      task: {
        title: 'Task from AI',
        difficulty: 'C' as const,
      },
    },
  };
}

function buildDeleteTaskAction(id: string) {
  return {
    id,
    type: 'deleteTask' as const,
    reason: 'Remove stale task',
    requiresConfirmation: true as const,
    payload: {
      taskId: `task-${id}`,
    },
  };
}

describe('AIActionPlanSchema', () => {
  it('accepts a valid mixed plan', () => {
    const result = AIActionPlanSchema.safeParse({
      version: '1.0.0',
      title: 'Morning optimization',
      rationale: 'Reorder workload and reduce clutter',
      operations: [
        buildCreateTaskAction('op-1'),
        {
          id: 'op-2',
          type: 'updateTaskStatus',
          reason: 'Move in-progress quest to today',
          requiresConfirmation: false,
          payload: {
            taskId: 'task-1',
            status: 'today',
          },
        },
      ],
    });

    expect(result.success).toBe(true);
  });

  it('accepts updateWidgetFrame operations with partial frame patches', () => {
    const result = AIActionPlanSchema.safeParse({
      version: '1.0.0',
      title: 'Widget tune-up',
      rationale: 'Adjust the AI console footprint',
      operations: [
        {
          id: 'frame-1',
          type: 'updateWidgetFrame',
          reason: 'Move AI console lower and wider',
          requiresConfirmation: false,
          payload: {
            widgetType: 'ai-console',
            frame: {
              x: 0,
              y: 6,
              w: 8,
            },
          },
        },
      ],
    });

    expect(result.success).toBe(true);
  });

  it('rejects updateWidgetFrame without frame or enabled change', () => {
    const result = AIActionPlanSchema.safeParse({
      version: '1.0.0',
      title: 'Invalid widget frame op',
      rationale: 'Missing required payload fields',
      operations: [
        {
          id: 'frame-1',
          type: 'updateWidgetFrame',
          reason: 'No-op payload should fail',
          requiresConfirmation: false,
          payload: {
            widgetType: 'stats',
          },
        },
      ],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const combined = result.error.issues.map((issue) => issue.message).join(' | ');
      expect(combined).toContain('updateWidgetFrame requires frame and/or enabled');
    }
  });

  it('rejects duplicate operation ids', () => {
    const result = AIActionPlanSchema.safeParse({
      version: '1.0.0',
      title: 'Duplicate ids',
      rationale: 'Should fail',
      operations: [buildCreateTaskAction('op-1'), buildCreateTaskAction('op-1')],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const combined = result.error.issues.map((issue) => issue.message).join(' | ');
      expect(combined).toContain("operation id 'op-1' is duplicated");
    }
  });

  it('rejects plans with too many destructive actions', () => {
    const destructiveActions = Array.from({ length: MAX_DESTRUCTIVE_OPERATIONS + 1 }, (_, idx) =>
      buildDeleteTaskAction(`del-${idx}`)
    );

    const result = AIActionPlanSchema.safeParse({
      version: '1.0.0',
      title: 'Too many destructive ops',
      rationale: 'Should hit safety cap',
      operations: destructiveActions,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const combined = result.error.issues.map((issue) => issue.message).join(' | ');
      expect(combined).toContain('destructive operations exceed');
    }
  });

  it('enforces clearAllData isolation rule', () => {
    const result = AIActionPlanSchema.safeParse({
      version: '1.0.0',
      title: 'Invalid clear-all combo',
      rationale: 'clearAllData cannot be mixed',
      operations: [
        {
          id: 'wipe-1',
          type: 'clearAllData',
          reason: 'Nuke everything',
          requiresConfirmation: true,
          payload: { scope: 'all' },
        },
        buildCreateTaskAction('op-2'),
      ],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const combined = result.error.issues.map((issue) => issue.message).join(' | ');
      expect(combined).toContain('clearAllData must be the only operation in a plan');
    }
  });

  it('identifies destructive action types and extracts destructive actions', () => {
    expect(isDestructiveActionType('deleteTask')).toBe(true);
    expect(isDestructiveActionType('createTask')).toBe(false);

    const plan = AIActionPlanSchema.parse({
      version: '1.0.0',
      title: 'Plan with one destructive action',
      rationale: 'Validate helper extraction',
      operations: [
        buildCreateTaskAction('op-1'),
        {
          id: 'wipe-layout',
          type: 'resetLayout',
          reason: 'Reset for a new preset',
          requiresConfirmation: true,
          payload: {},
        },
      ],
    });

    const destructiveActions = getDestructiveActions(plan);
    expect(destructiveActions).toHaveLength(1);
    expect(destructiveActions[0].type).toBe('resetLayout');
  });
});
