import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  FileCode2,
  PencilLine,
  Send,
  ShieldAlert,
  Terminal,
  Undo2,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  ACTION_DSL_VERSION,
  type AIAction,
  type AIActionPlan,
} from '@shared/types/ai-action.types';
import {
  LayoutPresetSchema,
  type LayoutPreset,
  type WidgetConfig,
  type WidgetType,
} from '@shared/types/layout.types';
import { DEFAULT_WIDGETS } from '@shared/constants/defaults';
import {
  TaskSchema,
  type CreateTaskInput,
  type Task,
  type TaskStatus,
  type TimeBlock,
} from '@shared/types/task.types';
import { Button } from '@ui/components/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@ui/components/Card';
import {
  applyCompiledPlan,
  compilePlan,
  parseAIActionPlanJson,
  undoAppliedPlan,
  type CompiledPlan,
  type UndoEntry,
} from '@/lib/ai/planReview';
import { isAndroidAiAvailable } from '@/lib/ai/androidAiRuntime';
import { isWebGpuInferenceAvailable } from '@/lib/ai/webAiRuntime';
import { getWebLlmRuntimeStatus } from '@/lib/ai/webLlmRuntime';
import { isWindowsAiRuntimeConfigured } from '@/lib/ai/windowsAiRuntime';
import { useAuthStore } from '@/stores/authStore';
import { useLayoutStore } from '@/stores/layoutStore';
import { useTaskStore } from '@/stores/taskStore';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

type UpdateWidgetFramePayload = Extract<AIAction, { type: 'updateWidgetFrame' }>['payload'];
type WidgetFramePatch = NonNullable<UpdateWidgetFramePayload['frame']>;

const TASK_PATH_REGEX = /^users\/[^/]+\/tasks\/[^/]+$/;
const LAYOUT_PATH_REGEX = /^users\/[^/]+\/layouts\/[^/]+$/;

const HELP_TEXT =
  'Commands:\n- plan my day\n- plan tomorrow for <topic> (example: dsa)\n- add/create tasks or quests\n- move tasks to today/backlog/in-progress/completed\n- schedule tasks for morning/afternoon/evening\n- show/hide widgets (quest board, stats, system log, ai console)\n- move or resize widgets (example: move stats widget to x 8 y 0, resize quest board to 8x6)\n- reshape UI for bodybuilding / fitness focus\n- fix/reset layout (example: i messed up the ui, fix it)\n- clear tasks / clear layout / clear all data\n- paste AIActionPlan JSON\n- undo';

const FALLBACK_TEXT =
  "I can control tasks, widgets, and layout via reviewable plans. Try: 'add 3 dsa quests for tomorrow', 'show stats widget', 'move my top tasks to today', 'move stats widget to x 8 y 0 and resize to 4x2', or 'i messed up the ui, fix it'.";

const TIME_BLOCKS: TimeBlock[] = ['morning', 'afternoon', 'evening'];
const WIDGET_ALIASES: Array<{ type: WidgetType; aliases: string[] }> = [
  { type: 'quest-board', aliases: ['quest board', 'quest boards', 'quests', 'tasks board'] },
  { type: 'level-xp', aliases: ['xp', 'level', 'xp widget', 'level widget'] },
  { type: 'system-log', aliases: ['system log', 'log', 'logs'] },
  { type: 'day-plan', aliases: ['day plan', 'planner', 'plan panel'] },
  { type: 'stats', aliases: ['stats', 'statistics', 'overview'] },
  { type: 'ai-console', aliases: ['ai console', 'assistant', 'ai panel'] },
  { type: 'streak', aliases: ['streak', 'streak widget'] },
  { type: 'achievements', aliases: ['achievement', 'achievements', 'badge', 'badges'] },
];

function extractDocIdFromPath(path: string): string | null {
  const parts = path.split('/');
  return parts.length === 4 ? (parts[3] ?? null) : null;
}

function toMillis(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  if (value && typeof value === 'object') {
    const timestamp = value as { toDate?: () => Date; seconds?: number; nanoseconds?: number };
    if (typeof timestamp.toDate === 'function') {
      return timestamp.toDate().getTime();
    }
    if (typeof timestamp.seconds === 'number') {
      return timestamp.seconds * 1000;
    }
  }
  return 0;
}

function sortTasksByCreatedAtDesc(tasks: Task[]): Task[] {
  return tasks.sort((left, right) => toMillis(right.createdAt) - toMillis(left.createdAt));
}

function cloneDefaultWidgets(): WidgetConfig[] {
  return DEFAULT_WIDGETS.map((widget) => ({
    ...widget,
    position: { ...widget.position },
    config: { ...widget.config },
  }));
}

function normalizeLayoutWidgets(widgets: WidgetConfig[]): WidgetConfig[] {
  const defaults = cloneDefaultWidgets();
  const widgetsById = new Map(widgets.map((widget) => [widget.id, widget]));

  return defaults.map((baseWidget) => {
    const incoming = widgetsById.get(baseWidget.id);
    if (!incoming) return baseWidget;

    return {
      ...baseWidget,
      enabled: incoming.enabled,
      position: { ...incoming.position },
      config: { ...incoming.config },
    };
  });
}

function nowId(offset = 0): string {
  return `${Date.now() + offset}`;
}

function createOperationId(prefix: string, index: number): string {
  return `${prefix}-${Date.now().toString(36)}-${index}`;
}

function containsAny(input: string, terms: string[]): boolean {
  return terms.some((term) => input.includes(term));
}

function normalizePrompt(input: string): string {
  return input.toLowerCase().replace(/\s+/g, ' ').trim();
}

function extractJsonCandidate(input: string): string | null {
  const trimmed = input.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    return trimmed;
  }

  const codeBlock = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return codeBlock?.[1]?.trim() ?? null;
}

function isPlanIntent(input: string): boolean {
  return containsAny(input, ['plan', 'schedule', 'organize', 'prioritize', 'roadmap', 'focus']);
}

function extractQuotedText(input: string): string | null {
  const quoted = input.match(/["']([^"']+)["']/);
  return quoted?.[1]?.trim() || null;
}

function inferDifficultyFromPrompt(input: string): CreateTaskInput['difficulty'] {
  if (containsAny(input, ['very hard', 'advanced', 'expert'])) return 'A';
  if (containsAny(input, ['hard', 'complex', 'difficult'])) return 'B';
  if (containsAny(input, ['easy', 'simple'])) return 'D';
  return 'C';
}

function inferPriorityFromPrompt(input: string): number {
  if (containsAny(input, ['urgent', 'critical'])) return 5;
  if (containsAny(input, ['important', 'high priority'])) return 4;
  if (containsAny(input, ['low priority'])) return 2;
  return 3;
}

function inferTopic(input: string): string | null {
  const quoted = extractQuotedText(input);
  if (quoted) return quoted;

  const doMatch = input.match(/(?:want to|wanna|do|work on|focus on)\s+([^,.!?]+)/i);
  if (doMatch?.[1]) return doMatch[1].trim();

  const forMatch = input.match(/(?:for|about)\s+([^,.!?]+)/i);
  if (forMatch?.[1]) return forMatch[1].trim();

  return null;
}

function isDsaTopic(input: string): boolean {
  const normalized = normalizePrompt(input);
  return containsAny(normalized, [
    'dsa',
    'data structure',
    'data structures',
    'algorithm',
    'algorithms',
    'leetcode',
    'coding interview',
  ]);
}

function buildDsaTaskInputs(forTomorrow: boolean): CreateTaskInput[] {
  const blocks: Array<TimeBlock | null> = ['morning', 'afternoon', 'evening', null];
  return [
    {
      title: 'DSA Warm-up: Arrays and Hashing',
      difficulty: 'D',
      estimateMinutes: 90,
      scheduledBlock: forTomorrow ? blocks[0] : null,
      tags: ['dsa', 'warmup'],
      category: 'DSA',
      priority: 4,
    },
    {
      title: 'DSA Core: Two Pointers and Sliding Window',
      difficulty: 'C',
      estimateMinutes: 120,
      scheduledBlock: forTomorrow ? blocks[1] : null,
      tags: ['dsa', 'patterns'],
      category: 'DSA',
      priority: 4,
    },
    {
      title: 'DSA Practice Set: 3 Timed Medium Problems',
      difficulty: 'B',
      estimateMinutes: 150,
      scheduledBlock: forTomorrow ? blocks[2] : null,
      tags: ['dsa', 'practice'],
      category: 'DSA',
      priority: 5,
    },
    {
      title: 'DSA Review: Mistakes and Notes Consolidation',
      difficulty: 'C',
      estimateMinutes: 60,
      scheduledBlock: forTomorrow ? blocks[3] : null,
      tags: ['dsa', 'review'],
      category: 'DSA',
      priority: 3,
    },
  ];
}

function buildTopicTaskInputs(
  topic: string,
  prompt: string,
  forTomorrow: boolean
): CreateTaskInput[] {
  const normalizedTopic = topic.trim() || 'Focused Work';
  const difficulty = inferDifficultyFromPrompt(prompt);
  const priority = inferPriorityFromPrompt(prompt);
  const titleBase =
    normalizedTopic.charAt(0).toUpperCase() + normalizedTopic.slice(1).toLowerCase();
  const blocks: Array<TimeBlock | null> = ['morning', 'afternoon', 'evening'];

  return [
    {
      title: `${titleBase} - Deep Focus Session`,
      description: `Execute the highest-impact work for ${normalizedTopic}.`,
      difficulty,
      estimateMinutes: 120,
      scheduledBlock: forTomorrow ? blocks[0] : null,
      tags: ['focus', 'ai-plan'],
      category: 'Planning',
      priority,
    },
    {
      title: `${titleBase} - Practice and Iteration`,
      description: `Run deliberate practice and refine weak points in ${normalizedTopic}.`,
      difficulty,
      estimateMinutes: 120,
      scheduledBlock: forTomorrow ? blocks[1] : null,
      tags: ['practice', 'ai-plan'],
      category: 'Planning',
      priority,
    },
    {
      title: `${titleBase} - Review and Next Actions`,
      description: `Summarize outcomes and decide next steps for ${normalizedTopic}.`,
      difficulty: difficulty === 'A' ? 'B' : difficulty,
      estimateMinutes: 60,
      scheduledBlock: forTomorrow ? blocks[2] : null,
      tags: ['review', 'ai-plan'],
      category: 'Planning',
      priority: Math.max(2, priority - 1),
    },
  ];
}

function toCreateTaskPlan(
  title: string,
  rationale: string,
  tasks: CreateTaskInput[]
): AIActionPlan {
  const operations: AIAction[] = tasks.slice(0, 8).map((task, index) => ({
    id: createOperationId('create', index + 1),
    type: 'createTask',
    reason: `Add '${task.title}' to the quest board.`,
    requiresConfirmation: false,
    payload: { task },
  }));

  return {
    version: ACTION_DSL_VERSION,
    title,
    rationale,
    operations,
  };
}

function detectTargetStatus(input: string): TaskStatus | null {
  if (containsAny(input, ['in-progress', 'in progress'])) return 'in-progress';
  if (input.includes('today')) return 'today';
  if (input.includes('backlog')) return 'backlog';
  if (containsAny(input, ['complete', 'completed', 'done'])) return 'completed';
  if (input.includes('archived')) return 'archived';
  return null;
}

function detectTargetTimeBlock(input: string): TimeBlock | null {
  if (input.includes('morning')) return 'morning';
  if (input.includes('afternoon')) return 'afternoon';
  if (containsAny(input, ['evening', 'night'])) return 'evening';
  return null;
}

function rankTaskMatch(task: Task, query: string): number {
  const normalizedTitle = normalizePrompt(task.title);
  const normalizedQuery = normalizePrompt(query);
  if (!normalizedQuery) return 0;
  if (normalizedTitle === normalizedQuery) return 100;
  if (normalizedTitle.includes(normalizedQuery)) return 80;

  const queryTokens = normalizedQuery.split(' ').filter(Boolean);
  const titleTokens = new Set(normalizedTitle.split(' ').filter(Boolean));
  const overlap = queryTokens.filter((token) => titleTokens.has(token)).length;
  return overlap * 10;
}

function findMatchingTasks(tasks: Task[], input: string): Task[] {
  const quoted = extractQuotedText(input);
  if (quoted) {
    return tasks
      .map((task) => ({ task, score: rankTaskMatch(task, quoted) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.task)
      .slice(0, 3);
  }

  const normalized = normalizePrompt(input);
  if (containsAny(normalized, ['all tasks', 'all quests', 'everything'])) {
    return [...tasks];
  }

  return [];
}

function resolveWidgetType(input: string): WidgetType | null {
  for (const candidate of WIDGET_ALIASES) {
    if (candidate.aliases.some((alias) => input.includes(alias))) {
      return candidate.type;
    }
  }

  return null;
}

function parseAxisValue(input: string, axis: 'x' | 'y' | 'w' | 'h'): number | undefined {
  const match = input.match(new RegExp(`\\b${axis}\\s*[:=]?\\s*(-?\\d+)\\b`, 'i'));
  if (!match?.[1]) return undefined;

  const parsed = Number.parseInt(match[1], 10);
  if (Number.isNaN(parsed)) return undefined;
  return axis === 'w' || axis === 'h' ? Math.max(1, parsed) : Math.max(0, parsed);
}

function parseNamedDimension(input: string, dimension: 'width' | 'height'): number | undefined {
  const match = input.match(new RegExp(`\\b${dimension}\\s*[:=]?\\s*(-?\\d+)\\b`, 'i'));
  if (!match?.[1]) return undefined;

  const parsed = Number.parseInt(match[1], 10);
  if (Number.isNaN(parsed)) return undefined;
  return Math.max(1, parsed);
}

function extractWidgetFramePatch(input: string): WidgetFramePatch {
  const patch: WidgetFramePatch = {};
  const x = parseAxisValue(input, 'x');
  const y = parseAxisValue(input, 'y');
  const wAxis = parseAxisValue(input, 'w');
  const hAxis = parseAxisValue(input, 'h');
  const width = parseNamedDimension(input, 'width');
  const height = parseNamedDimension(input, 'height');

  if (x !== undefined) patch.x = x;
  if (y !== undefined) patch.y = y;
  if (wAxis !== undefined) patch.w = wAxis;
  if (hAxis !== undefined) patch.h = hAxis;
  if (width !== undefined && patch.w === undefined) patch.w = width;
  if (height !== undefined && patch.h === undefined) patch.h = height;

  const sizeMatch = input.match(/\b(\d+)\s*[x\u00d7]\s*(\d+)\b/i);
  if (sizeMatch) {
    if (patch.w === undefined) {
      patch.w = Math.max(1, Number.parseInt(sizeMatch[1] ?? '0', 10));
    }
    if (patch.h === undefined) {
      patch.h = Math.max(1, Number.parseInt(sizeMatch[2] ?? '0', 10));
    }
  }

  return patch;
}

function parseWidgetFrameIntent(input: string): UpdateWidgetFramePayload | null {
  const widgetType = resolveWidgetType(input);
  if (!widgetType) return null;

  const frame = extractWidgetFramePatch(input);
  const enable = containsAny(input, ['show', 'enable', 'turn on'])
    ? true
    : containsAny(input, ['hide', 'disable', 'turn off'])
      ? false
      : undefined;

  const hasFramePatch = Object.keys(frame).length > 0;
  const hasFrameSignal =
    hasFramePatch ||
    containsAny(input, [
      'move',
      'position',
      'place',
      'put',
      'shift',
      'resize',
      'frame',
      'rearrange',
      'reshape',
      'layout',
      'width',
      'height',
    ]);

  if (!hasFrameSignal || (enable === undefined && !hasFramePatch)) {
    return null;
  }

  const payload: UpdateWidgetFramePayload = { widgetType };
  if (hasFramePatch) payload.frame = frame;
  if (enable !== undefined) payload.enabled = enable;
  return payload;
}

function createUpdateWidgetFrameAction(
  id: string,
  reason: string,
  payload: UpdateWidgetFramePayload
): AIAction {
  return {
    id,
    type: 'updateWidgetFrame',
    reason,
    requiresConfirmation: false,
    payload,
  };
}

function isBodybuildingLayoutIntent(input: string): boolean {
  const hasFitnessSignal = containsAny(input, [
    'bodybuilding',
    'body building',
    'body-building',
    'fitness',
    'workout',
    'gym',
    'lifting',
    'strength',
    'muscle',
  ]);
  const hasLayoutSignal = containsAny(input, [
    'reshape',
    'rearrange',
    'redesign',
    'layout',
    'ui',
    'interface',
    'dashboard',
    'console',
  ]);
  return hasFitnessSignal && hasLayoutSignal;
}

function isLayoutRecoveryIntent(input: string): boolean {
  const hasLayoutContext = containsAny(input, [
    'layout',
    'ui',
    'interface',
    'dashboard',
    'console',
    'widget',
    'widgets',
    'arranged',
    'arrangement',
  ]);

  if (!hasLayoutContext) return false;

  return containsAny(input, [
    'fix it',
    'fix this',
    'fix',
    'reset',
    'restore',
    'revert',
    'undo',
    'messed up',
    'mess up',
    'fucked up',
    'screwed up',
    'broken',
    'broke',
    'ruined',
    'wrecked',
  ]);
}

function buildBodybuildingLayoutPlan(): AIActionPlan {
  const operations: AIAction[] = [
    {
      id: createOperationId('body-toggle', 1),
      type: 'toggleWidget',
      reason: 'Ensure quest board is visible for workout planning.',
      requiresConfirmation: false,
      payload: { widgetType: 'quest-board', enabled: true },
    },
    createUpdateWidgetFrameAction(
      createOperationId('body-frame', 2),
      'Expand quest board as the primary training plan panel.',
      { widgetType: 'quest-board', frame: { x: 0, y: 0, w: 8, h: 6 }, enabled: true }
    ),
    {
      id: createOperationId('body-toggle', 3),
      type: 'toggleWidget',
      reason: 'Keep AI console visible for workout adjustments.',
      requiresConfirmation: false,
      payload: { widgetType: 'ai-console', enabled: true },
    },
    createUpdateWidgetFrameAction(
      createOperationId('body-frame', 4),
      'Move AI console below the quest board for active coaching.',
      { widgetType: 'ai-console', frame: { x: 0, y: 6, w: 8, h: 4 }, enabled: true }
    ),
    createUpdateWidgetFrameAction(
      createOperationId('body-frame', 5),
      'Pin stats widget as top-right progress telemetry.',
      { widgetType: 'stats', frame: { x: 8, y: 0, w: 4, h: 2 }, enabled: true }
    ),
    createUpdateWidgetFrameAction(
      createOperationId('body-frame', 6),
      'Place streak widget under stats to track consistency.',
      { widgetType: 'streak', frame: { x: 8, y: 2, w: 4, h: 2 }, enabled: true }
    ),
    createUpdateWidgetFrameAction(
      createOperationId('body-frame', 7),
      'Keep level XP visible for progression feedback.',
      { widgetType: 'level-xp', frame: { x: 8, y: 4, w: 4, h: 2 }, enabled: true }
    ),
    createUpdateWidgetFrameAction(
      createOperationId('body-frame', 8),
      'Reserve achievements slot for milestone badges.',
      { widgetType: 'achievements', frame: { x: 8, y: 6, w: 4, h: 2 }, enabled: true }
    ),
    {
      id: createOperationId('body-toggle', 9),
      type: 'toggleWidget',
      reason: 'Hide system log to reduce distraction during training sessions.',
      requiresConfirmation: false,
      payload: { widgetType: 'system-log', enabled: false },
    },
  ];

  return {
    version: ACTION_DSL_VERSION,
    title: 'Bodybuilding Focus Layout',
    rationale:
      'Reshape the dashboard into a training-oriented layout with a large quest board and focused progression widgets.',
    operations,
  };
}

function generatePlanFromTasks(tasks: Task[]): AIActionPlan {
  const candidates = tasks
    .filter((task) => task.status === 'backlog')
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 4);

  const operations: AIAction[] = [];

  if (candidates.length === 0) {
    return toCreateTaskPlan('AI Daily Focus Plan', 'Create starter quests for today.', [
      {
        title: 'Review priorities for today',
        description: 'Create a focused list of top 3 tasks for today.',
        difficulty: 'E',
        estimateMinutes: 20,
        scheduledBlock: 'morning',
        tags: ['planning', 'ai'],
        category: 'Planning',
        priority: 3,
      },
    ]);
  }

  candidates.forEach((task, index) => {
    const slot = TIME_BLOCKS[index % TIME_BLOCKS.length];
    operations.push({
      id: createOperationId('status', index * 2 + 1),
      type: 'updateTaskStatus',
      reason: `Promote '${task.title}' into today's focus list.`,
      requiresConfirmation: false,
      payload: {
        taskId: task.id,
        status: 'today',
      },
    });
    operations.push({
      id: createOperationId('schedule', index * 2 + 2),
      type: 'scheduleTask',
      reason: `Assign '${task.title}' to ${slot}.`,
      requiresConfirmation: false,
      payload: {
        taskId: task.id,
        scheduledBlock: slot,
      },
    });
  });

  return {
    version: ACTION_DSL_VERSION,
    title: 'AI Daily Focus Plan',
    rationale: 'Move top backlog items to today and assign time blocks for execution.',
    operations,
  };
}

function buildIntentDrivenPlan(input: string, tasks: Task[]): AIActionPlan | null {
  const normalized = normalizePrompt(input);
  const hasTomorrowIntent = normalized.includes('tomorrow');
  const topic = inferTopic(input) ?? '';

  if (containsAny(normalized, ['clear all data', 'wipe all data', 'delete everything'])) {
    return {
      version: ACTION_DSL_VERSION,
      title: 'Clear All Data',
      rationale: 'Requested full data reset from command.',
      operations: [
        {
          id: createOperationId('clear-all', 1),
          type: 'clearAllData',
          reason: 'User explicitly requested a full data wipe.',
          requiresConfirmation: true,
          payload: { scope: 'all' },
        },
      ],
    };
  }

  if (containsAny(normalized, ['clear tasks', 'delete all tasks', 'wipe tasks'])) {
    return {
      version: ACTION_DSL_VERSION,
      title: 'Clear Task Data',
      rationale: 'Requested task-only reset from command.',
      operations: [
        {
          id: createOperationId('clear-tasks', 1),
          type: 'clearAllData',
          reason: 'User requested clearing task data.',
          requiresConfirmation: true,
          payload: { scope: 'tasks' },
        },
      ],
    };
  }

  if (containsAny(normalized, ['clear layout', 'wipe layout', 'reset all widgets'])) {
    return {
      version: ACTION_DSL_VERSION,
      title: 'Clear Layout Data',
      rationale: 'Requested layout-only reset from command.',
      operations: [
        {
          id: createOperationId('clear-layout', 1),
          type: 'clearAllData',
          reason: 'User requested clearing layout data.',
          requiresConfirmation: true,
          payload: { scope: 'layout' },
        },
      ],
    };
  }

  if (containsAny(normalized, ['reset layout', 'restore default layout'])) {
    return {
      version: ACTION_DSL_VERSION,
      title: 'Reset Layout',
      rationale: 'Restore the main console layout to default widget positions.',
      operations: [
        {
          id: createOperationId('reset-layout', 1),
          type: 'resetLayout',
          reason: 'User asked to reset the layout.',
          requiresConfirmation: true,
          payload: {},
        },
      ],
    };
  }

  if (isLayoutRecoveryIntent(normalized)) {
    return {
      version: ACTION_DSL_VERSION,
      title: 'Recover Layout',
      rationale: 'Detected a layout-recovery request after UI arrangement issues.',
      operations: [
        {
          id: createOperationId('recover-layout', 1),
          type: 'resetLayout',
          reason: 'Restore the console layout to safe default positions.',
          requiresConfirmation: true,
          payload: {},
        },
      ],
    };
  }

  if (isBodybuildingLayoutIntent(normalized)) {
    return buildBodybuildingLayoutPlan();
  }

  const wantsCreateTasks =
    containsAny(normalized, ['add', 'create', 'make', 'new']) &&
    containsAny(normalized, [
      'task',
      'tasks',
      'quest',
      'quests',
      'quest board',
      'quest boards',
      'stuff',
    ]);

  if (wantsCreateTasks || (isPlanIntent(normalized) && (hasTomorrowIntent || Boolean(topic)))) {
    const taskInputs = isDsaTopic(`${input} ${topic}`)
      ? buildDsaTaskInputs(hasTomorrowIntent)
      : buildTopicTaskInputs(topic || 'Focused Work', input, hasTomorrowIntent);

    return toCreateTaskPlan(
      hasTomorrowIntent ? 'Tomorrow Focus Plan' : 'AI Task Expansion Plan',
      hasTomorrowIntent
        ? 'Break the requested focus area into concrete quest-board tasks for tomorrow.'
        : 'Convert your request into concrete quest-board tasks.',
      taskInputs
    );
  }

  const statusTarget = detectTargetStatus(normalized);
  if (statusTarget && containsAny(normalized, ['move', 'set', 'mark', 'promote', 'push'])) {
    const explicitMatches = findMatchingTasks(tasks, input);
    const candidates =
      explicitMatches.length > 0
        ? explicitMatches
        : tasks
            .filter((task) => task.status !== statusTarget)
            .sort((a, b) => b.priority - a.priority)
            .slice(0, 3);

    if (candidates.length > 0) {
      return {
        version: ACTION_DSL_VERSION,
        title: `Move Tasks to ${statusTarget}`,
        rationale: 'Update task status based on user command.',
        operations: candidates.map((task, index) => ({
          id: createOperationId('move-status', index + 1),
          type: 'updateTaskStatus',
          reason: `Move '${task.title}' to ${statusTarget}.`,
          requiresConfirmation: false,
          payload: {
            taskId: task.id,
            status: statusTarget,
          },
        })),
      };
    }
  }

  const timeBlock = detectTargetTimeBlock(normalized);
  if (timeBlock && containsAny(normalized, ['schedule', 'assign', 'slot', 'time block'])) {
    const explicitMatches = findMatchingTasks(tasks, input);
    const candidates =
      explicitMatches.length > 0
        ? explicitMatches
        : tasks
            .filter((task) => task.status === 'today' || task.status === 'backlog')
            .sort((a, b) => b.priority - a.priority)
            .slice(0, 3);

    if (candidates.length > 0) {
      return {
        version: ACTION_DSL_VERSION,
        title: `Schedule Tasks for ${timeBlock}`,
        rationale: 'Assign selected tasks to requested time block.',
        operations: candidates.map((task, index) => ({
          id: createOperationId('schedule-task', index + 1),
          type: 'scheduleTask',
          reason: `Assign '${task.title}' to ${timeBlock}.`,
          requiresConfirmation: false,
          payload: {
            taskId: task.id,
            scheduledBlock: timeBlock,
          },
        })),
      };
    }
  }

  const widgetFramePayload = parseWidgetFrameIntent(normalized);
  if (widgetFramePayload) {
    const frame = widgetFramePayload.frame;
    const frameParts = [
      frame?.x !== undefined ? `x ${frame.x}` : null,
      frame?.y !== undefined ? `y ${frame.y}` : null,
      frame?.w !== undefined ? `w ${frame.w}` : null,
      frame?.h !== undefined ? `h ${frame.h}` : null,
    ].filter(Boolean);
    const modeSuffix =
      widgetFramePayload.enabled === undefined
        ? ''
        : widgetFramePayload.enabled
          ? ' and enable it'
          : ' and disable it';

    return {
      version: ACTION_DSL_VERSION,
      title: `Update ${widgetFramePayload.widgetType} Widget`,
      rationale: 'Adjust widget placement/size based on direct UI control command.',
      operations: [
        createUpdateWidgetFrameAction(
          createOperationId('widget-frame', 1),
          frameParts.length > 0
            ? `Set ${widgetFramePayload.widgetType} to ${frameParts.join(', ')}${modeSuffix}.`
            : `Toggle ${widgetFramePayload.widgetType}${modeSuffix}.`,
          widgetFramePayload
        ),
      ],
    };
  }

  const widgetType = resolveWidgetType(normalized);
  if (widgetType) {
    const enable =
      containsAny(normalized, ['show', 'enable', 'turn on', 'open']) ||
      !containsAny(normalized, ['hide', 'disable', 'turn off']);

    if (containsAny(normalized, ['show', 'hide', 'enable', 'disable', 'turn on', 'turn off'])) {
      return {
        version: ACTION_DSL_VERSION,
        title: `${enable ? 'Show' : 'Hide'} Widget`,
        rationale: 'Toggle widget visibility based on command.',
        operations: [
          {
            id: createOperationId('toggle-widget', 1),
            type: 'toggleWidget',
            reason: `${enable ? 'Show' : 'Hide'} ${widgetType} widget.`,
            requiresConfirmation: false,
            payload: {
              widgetType,
              enabled: enable,
            },
          },
        ],
      };
    }
  }

  if (isPlanIntent(normalized)) {
    return generatePlanFromTasks(tasks);
  }

  return null;
}

function toErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (/missing or insufficient permissions|permission[- ]denied/i.test(error.message)) {
      return 'Firestore denied access. Check sign-in and deploy Firestore rules for this project.';
    }
    return error.message;
  }
  return 'Unknown error';
}

export const AiConsoleWidget: React.FC = () => {
  const { user } = useAuthStore();
  const { tasks, setTasks } = useTaskStore();
  const { currentPresetId, widgets, hydrateLayout } = useLayoutStore();

  const [messages, setMessages] = useState<Message[]>([
    {
      id: '0',
      role: 'assistant',
      content:
        'AI console ready. You can ask me to add quests, schedule tasks, move statuses, and show/hide widgets before applying.',
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<CompiledPlan | null>(null);
  const [planJson, setPlanJson] = useState('');
  const [isModifyMode, setIsModifyMode] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const [isUndoing, setIsUndoing] = useState(false);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [runtimeHint, setRuntimeHint] = useState('Detecting local runtimes...');

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, pendingPlan]);

  useEffect(() => {
    let mounted = true;

    const detectRuntimeAvailability = async () => {
      const runtimes: string[] = [];

      if (isAndroidAiAvailable()) {
        runtimes.push('Android NNAPI');
      }
      if (isWebGpuInferenceAvailable()) {
        runtimes.push('WebGPU');
      }
      if (isWindowsAiRuntimeConfigured()) {
        runtimes.push('Windows DirectML');
      }

      try {
        const webLlmStatus = await getWebLlmRuntimeStatus();
        if (webLlmStatus.initialized && webLlmStatus.selectedModelId) {
          runtimes.push(`WebLLM:${webLlmStatus.selectedModelId}`);
        } else {
          runtimes.push('WebLLM');
        }
      } catch {
        // Ignore non-critical WebLLM status probe failures.
      }

      if (!mounted) return;
      setRuntimeHint(
        runtimes.length > 0 ? `Runtimes: ${runtimes.join(' | ')}` : 'Rule-based planner'
      );
    };

    void detectRuntimeAvailability();

    return () => {
      mounted = false;
    };
  }, []);

  const applyLocalMutations = useCallback(
    (entries: Array<{ path: string; value: unknown | null }>) => {
      if (entries.length === 0) return;

      const taskMap = new Map(useTaskStore.getState().tasks.map((task) => [task.id, task]));
      let sawTaskMutation = false;
      let sawLayoutMutation = false;
      let currentLayoutDeleted = false;
      let preferredLayout: LayoutPreset | null = null;

      for (const entry of entries) {
        if (TASK_PATH_REGEX.test(entry.path)) {
          sawTaskMutation = true;
          const taskId = extractDocIdFromPath(entry.path);
          if (!taskId) continue;

          if (entry.value === null) {
            taskMap.delete(taskId);
            continue;
          }

          const parsedTask = TaskSchema.safeParse(entry.value);
          if (!parsedTask.success) continue;
          taskMap.set(parsedTask.data.id, parsedTask.data);
          continue;
        }

        if (LAYOUT_PATH_REGEX.test(entry.path)) {
          sawLayoutMutation = true;
          const layoutId = extractDocIdFromPath(entry.path);
          if (!layoutId) continue;

          if (entry.value === null) {
            if (layoutId === currentPresetId) {
              currentLayoutDeleted = true;
            }
            continue;
          }

          const parsedLayout = LayoutPresetSchema.safeParse(entry.value);
          if (!parsedLayout.success) continue;
          const candidate = parsedLayout.data;

          if (candidate.isDefault) {
            preferredLayout = candidate;
            continue;
          }

          if (!preferredLayout && (candidate.id === currentPresetId || currentPresetId === null)) {
            preferredLayout = candidate;
          }
        }
      }

      if (sawTaskMutation) {
        setTasks(sortTasksByCreatedAtDesc(Array.from(taskMap.values())));
      }

      if (preferredLayout) {
        hydrateLayout(normalizeLayoutWidgets(preferredLayout.widgets), preferredLayout.id);
      } else if (sawLayoutMutation && currentLayoutDeleted) {
        hydrateLayout(cloneDefaultWidgets(), null);
      }
    },
    [currentPresetId, hydrateLayout, setTasks]
  );

  const appendAssistantMessage = (content: string) => {
    setMessages((prev) => [
      ...prev,
      {
        id: nowId(1),
        role: 'assistant',
        content,
        timestamp: new Date(),
      },
    ]);
  };

  const appendUserMessage = (content: string) => {
    setMessages((prev) => [
      ...prev,
      {
        id: nowId(),
        role: 'user',
        content,
        timestamp: new Date(),
      },
    ]);
  };

  const buildPreviewFromPlan = async (plan: AIActionPlan) => {
    if (!user) throw new Error('Sign in is required before applying plans.');
    const compiled = await compilePlan({
      userId: user.uid,
      plan,
      currentLayoutId: currentPresetId,
      fallbackTasks: tasks,
      fallbackWidgets: widgets,
    });
    setPendingPlan(compiled);
    setPlanJson(JSON.stringify(compiled.plan, null, 2));
    setIsModifyMode(false);
    setPlanError(null);
  };

  const handleUndo = async () => {
    if (!user) {
      setPlanError('Sign in is required before undo.');
      return;
    }

    const lastUndo = undoStack[undoStack.length - 1];
    if (!lastUndo) {
      setPlanError('No applied plan to undo.');
      return;
    }

    setIsUndoing(true);
    setPlanError(null);
    try {
      await undoAppliedPlan(user.uid, lastUndo);
      applyLocalMutations(
        lastUndo.mutations.map((mutation) => ({
          path: mutation.path,
          value: mutation.before,
        }))
      );
      setUndoStack((prev) => prev.slice(0, -1));
      appendAssistantMessage(
        `Undo complete. Restored ${lastUndo.mutations.length} document changes from '${lastUndo.planTitle}'.`
      );
    } catch (error) {
      const message = toErrorMessage(error);
      setPlanError(message);
      appendAssistantMessage(`Undo failed: ${message}`);
    } finally {
      setIsUndoing(false);
    }
  };

  const handleApply = async () => {
    if (!user || !pendingPlan) return;

    setIsApplying(true);
    setPlanError(null);
    try {
      const undo = await applyCompiledPlan(user.uid, pendingPlan);
      applyLocalMutations(
        pendingPlan.mutations.map((mutation) => ({
          path: mutation.path,
          value: mutation.after,
        }))
      );
      setUndoStack((prev) => [...prev.slice(-4), undo]);
      appendAssistantMessage(
        `Applied '${pendingPlan.preview.title}' (${pendingPlan.preview.operationCount} operations, ${pendingPlan.mutations.length} document writes).`
      );
      setPendingPlan(null);
      setIsModifyMode(false);
    } catch (error) {
      const message = toErrorMessage(error);
      setPlanError(message);
      appendAssistantMessage(`Apply failed: ${message}`);
    } finally {
      setIsApplying(false);
    }
  };

  const handleCancel = () => {
    setPendingPlan(null);
    setIsModifyMode(false);
    setPlanError(null);
    appendAssistantMessage('Plan review canceled.');
  };

  const handleRebuildFromJson = async () => {
    if (!user) {
      setPlanError('Sign in is required before rebuilding.');
      return;
    }

    setIsTyping(true);
    setPlanError(null);
    try {
      const parsed = parseAIActionPlanJson(planJson);
      await buildPreviewFromPlan(parsed);
      appendAssistantMessage('Updated preview generated from modified plan JSON.');
    } catch (error) {
      const message = toErrorMessage(error);
      setPlanError(message);
      appendAssistantMessage(`Plan JSON invalid: ${message}`);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text) return;
    if (isTyping || isApplying || isUndoing) return;

    appendUserMessage(text);
    setInput('');
    setIsTyping(true);
    setPlanError(null);

    try {
      const normalized = text.toLowerCase();

      if (normalized === 'help') {
        appendAssistantMessage(HELP_TEXT);
        return;
      }

      if (normalized === 'undo') {
        await handleUndo();
        return;
      }

      let plan: AIActionPlan | null = null;
      const jsonCandidate = extractJsonCandidate(text);
      if (jsonCandidate) {
        plan = parseAIActionPlanJson(jsonCandidate);
      } else {
        plan = buildIntentDrivenPlan(text, tasks);
      }

      if (!plan) {
        appendAssistantMessage(FALLBACK_TEXT);
        return;
      }

      await buildPreviewFromPlan(plan);
      appendAssistantMessage(
        'Plan preview ready. Review all diffs below, then choose Apply, Cancel, or Modify.'
      );
    } catch (error) {
      const message = toErrorMessage(error);
      setPlanError(message);
      appendAssistantMessage(`Could not prepare a plan preview: ${message}`);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <Card glow className="flex h-full flex-col">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Terminal size={16} className="text-neon-cyan" />
          <CardTitle>AI Console</CardTitle>
        </div>
        <span className="bg-neon-cyan/10 text-neon-cyan rounded px-2 py-0.5 font-mono text-[10px]">
          REVIEW MODE
        </span>
        <span className="font-mono text-[10px] text-gray-500">{runtimeHint}</span>
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {pendingPlan && (
          <div className="border-neon-cyan/30 bg-neon-cyan/5 mb-3 flex max-h-[62%] min-h-0 flex-col rounded-lg border p-3">
            <div className="mb-2 flex items-start justify-between gap-2">
              <div>
                <p className="text-neon-cyan font-mono text-[11px] uppercase tracking-wide">
                  Plan Preview
                </p>
                <p className="text-sm font-medium text-gray-100">{pendingPlan.preview.title}</p>
                <p className="text-xs text-gray-400">{pendingPlan.preview.rationale}</p>
              </div>
              <div className="text-right font-mono text-[10px] text-gray-300">
                <div>{pendingPlan.preview.operationCount} ops</div>
                <div>
                  {pendingPlan.preview.summary.create} create / {pendingPlan.preview.summary.update}{' '}
                  update / {pendingPlan.preview.summary.delete} delete
                </div>
              </div>
            </div>

            {pendingPlan.preview.warnings.length > 0 && (
              <div className="mb-2 space-y-1 rounded border border-amber-400/30 bg-amber-500/10 p-2">
                {pendingPlan.preview.warnings.map((warning) => (
                  <p key={warning} className="text-[11px] text-amber-200">
                    {warning}
                  </p>
                ))}
              </div>
            )}

            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
              {pendingPlan.preview.operations.map((operation) => (
                <div
                  key={operation.id}
                  className={`rounded border p-2 ${
                    operation.destructive
                      ? 'border-neon-red/40 bg-neon-red/10'
                      : 'border-white/10 bg-black/20'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wide text-gray-300">
                      {operation.type}
                    </span>
                    {operation.destructive && <ShieldAlert size={13} className="text-neon-red" />}
                  </div>
                  <p className="text-xs text-gray-200">{operation.title}</p>

                  <div className="mt-1 space-y-1">
                    {operation.fields.map((field) => (
                      <div
                        key={`${operation.id}:${field.field}:${field.before}:${field.after}`}
                        className="flex items-start justify-between gap-2 text-[11px]"
                      >
                        <span className="font-mono uppercase tracking-wide text-gray-500">
                          {field.field}
                        </span>
                        <span className="text-right text-gray-300">
                          {field.before} {'->'} {field.after}
                        </span>
                      </div>
                    ))}
                  </div>

                  {operation.warnings.length > 0 && (
                    <div className="mt-1 space-y-1">
                      {operation.warnings.map((warning) => (
                        <p
                          key={`${operation.id}:${warning}`}
                          className="text-[11px] text-amber-300"
                        >
                          {warning}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {isModifyMode && (
              <div className="mt-3 space-y-2">
                <textarea
                  value={planJson}
                  onChange={(event) => setPlanJson(event.target.value)}
                  className="console-input h-40 w-full rounded-lg p-2 font-mono text-xs"
                  spellCheck={false}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleRebuildFromJson}
                  disabled={isTyping}
                >
                  <FileCode2 size={14} />
                  Rebuild Preview
                </Button>
              </div>
            )}

            {planError && <p className="text-neon-red mt-2 text-xs">{planError}</p>}

            <div className="mt-3 flex shrink-0 flex-wrap gap-2">
              <Button size="sm" onClick={handleApply} disabled={isApplying || isUndoing}>
                {isApplying ? 'Applying...' : 'Apply'}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={handleCancel}
                disabled={isApplying || isUndoing}
              >
                <X size={14} />
                Cancel
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setIsModifyMode((prev) => !prev)}
                disabled={isApplying || isUndoing}
              >
                <PencilLine size={14} />
                {isModifyMode ? 'Hide JSON' : 'Modify'}
              </Button>
            </div>
          </div>
        )}

        <div ref={scrollRef} className="mb-3 flex-1 space-y-3 overflow-y-auto pr-1">
          <AnimatePresence>
            {messages.map((message) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex gap-2 ${message.role === 'user' ? 'justify-end' : ''}`}
              >
                {message.role === 'assistant' && (
                  <div className="border-neon-cyan/20 bg-neon-cyan/10 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border">
                    <Bot size={12} className="text-neon-cyan" />
                  </div>
                )}

                <div
                  className={`max-w-[82%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${
                    message.role === 'user'
                      ? 'border-neon-purple/20 bg-neon-purple/15 border text-gray-200'
                      : 'border border-white/5 bg-white/[0.03] text-gray-300'
                  }`}
                >
                  {message.content}
                </div>

                {message.role === 'user' && (
                  <div className="border-neon-purple/20 bg-neon-purple/10 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border">
                    <UserIcon size={12} className="text-neon-purple" />
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {isTyping && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2"
            >
              <div className="border-neon-cyan/20 bg-neon-cyan/10 flex h-6 w-6 items-center justify-center rounded-lg border">
                <Bot size={12} className="text-neon-cyan" />
              </div>
              <div className="flex gap-1 px-3 py-2">
                <span className="bg-neon-cyan/60 h-1.5 w-1.5 animate-bounce rounded-full [animation-delay:-0.3s]" />
                <span className="bg-neon-cyan/60 h-1.5 w-1.5 animate-bounce rounded-full [animation-delay:-0.15s]" />
                <span className="bg-neon-cyan/60 h-1.5 w-1.5 animate-bounce rounded-full" />
              </div>
            </motion.div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  void handleSend();
                }
              }}
              placeholder="Ask for a plan, paste JSON, or type help..."
              className="console-input flex-1 rounded-lg px-3 py-2 text-sm"
            />
            <button
              onClick={() => {
                void handleSend();
              }}
              disabled={!input.trim() || isTyping || isApplying || isUndoing}
              className="border-neon-cyan/20 bg-neon-cyan/10 text-neon-cyan hover:bg-neon-cyan/20 rounded-lg border p-2.5 transition-colors disabled:opacity-30"
            >
              <Send size={16} />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-gray-500">
              Plan review supports Apply, Cancel, Modify, and Undo.
            </p>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void handleUndo();
              }}
              disabled={undoStack.length === 0 || isUndoing || isApplying}
            >
              <Undo2 size={14} />
              {isUndoing ? 'Undoing...' : `Undo (${undoStack.length})`}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
