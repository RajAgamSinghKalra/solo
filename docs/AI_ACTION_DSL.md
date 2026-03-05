# AI Action DSL

## Purpose

The AI Action DSL is the only allowed mutation language for AI-generated operations.  
Every action and every action plan is validated by Zod before execution.

Source of truth:

- `packages/shared/src/types/ai-action.types.ts`
- `packages/ai-core/src/action-dsl.ts`

## Version

- `ACTION_DSL_VERSION`: `1.0.0`

## Supported Action Types

- `createTask`
- `updateTask`
- `updateTaskStatus`
- `scheduleTask`
- `toggleWidget`
- `updateWidgetFrame`
- `setLayoutPreset`
- `deleteTask` (destructive)
- `resetLayout` (destructive)
- `clearAllData` (destructive)

## Safety Model

- Destructive actions must include `requiresConfirmation: true`.
- `clearAllData` must be the only operation in a plan.
- Destructive operations are capped per plan (`MAX_DESTRUCTIVE_OPERATIONS`).
- Duplicate operation ids are rejected.
- Unknown keys are rejected (`.strict()` objects across actions/plans).

Helpers:

- `isDestructiveActionType(action.type)`
- `getDestructiveActions(plan)`

## Global Constraints

- Maximum operations per plan: `MAX_ACTION_OPERATIONS = 12`
- Maximum destructive operations per plan: `MAX_DESTRUCTIVE_OPERATIONS = 3`
- Action id length: `1..64`
- Action reason length: `1..500`
- Plan title length: `1..240`
- Plan rationale length: `1..1000`

## Plan Shape

```ts
type AIActionPlan = {
  version: '1.0.0';
  title: string;
  rationale: string;
  operations: AIAction[];
};
```

## Validation

Use either direct schema parse:

```ts
AIActionPlanSchema.parse(input);
```

Or shared validation helpers:

```ts
validateAIAction(input);
validateAIActionPlan(input);
```

## Example (Valid)

```json
{
  "version": "1.0.0",
  "title": "Plan today",
  "rationale": "Move one task to today and schedule it.",
  "operations": [
    {
      "id": "op-1",
      "type": "updateTaskStatus",
      "reason": "Task should be prioritized for today",
      "requiresConfirmation": false,
      "payload": {
        "taskId": "task-123",
        "status": "today"
      }
    },
    {
      "id": "op-2",
      "type": "scheduleTask",
      "reason": "User asked for a morning schedule",
      "requiresConfirmation": false,
      "payload": {
        "taskId": "task-123",
        "scheduledBlock": "morning"
      }
    }
  ]
}
```

## Example (Rejected)

`deleteTask` without confirmation is rejected:

```json
{
  "id": "op-1",
  "type": "deleteTask",
  "reason": "Cleanup",
  "requiresConfirmation": false,
  "payload": { "taskId": "task-123" }
}
```
