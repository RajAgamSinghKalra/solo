import {
  Timestamp,
  collection,
  doc,
  getDocs,
  writeBatch,
  type DocumentData,
  type DocumentReference,
} from 'firebase/firestore';
import { DEFAULT_WIDGETS } from '@shared/constants/defaults';
import { DIFFICULTY_XP } from '@shared/constants/gamification';
import {
  dayPlanConverter,
  eventConverter,
  layoutPresetConverter,
  taskConverter,
} from '@shared/firestore/converters';
import {
  ACTION_DSL_VERSION,
  AIActionPlanSchema,
  type AIAction,
  type AIActionPlan,
} from '@shared/types/ai-action.types';
import type { DayPlan } from '@shared/types/dayplan.types';
import type { Event } from '@shared/types/event.types';
import type { LayoutPreset, WidgetConfig } from '@shared/types/layout.types';
import type { CreateTaskInput, Task, TimeBlock } from '@shared/types/task.types';
import { db } from '@/lib/firebase';
import { eventRepository } from '@/lib/repositories/eventRepository';

const MAX_BATCH_WRITES = 450;

export interface PlanDiffField {
  field: string;
  before: string;
  after: string;
}

export interface PlanDiffOperation {
  id: string;
  type: AIAction['type'];
  title: string;
  destructive: boolean;
  fields: PlanDiffField[];
  warnings: string[];
}

export interface PlanPreview {
  version: typeof ACTION_DSL_VERSION;
  title: string;
  rationale: string;
  warnings: string[];
  operationCount: number;
  destructiveCount: number;
  summary: {
    create: number;
    update: number;
    delete: number;
  };
  operations: PlanDiffOperation[];
  generatedAtMs: number;
}

interface CompiledMutation {
  path: string;
  ref: DocumentReference<DocumentData>;
  before: DocumentData | null;
  after: DocumentData | null;
}

export interface CompiledPlan {
  plan: AIActionPlan;
  preview: PlanPreview;
  mutations: CompiledMutation[];
}

export interface UndoMutation {
  path: string;
  before: DocumentData | null;
}

export interface UndoEntry {
  id: string;
  planTitle: string;
  createdAtMs: number;
  mutations: UndoMutation[];
}

interface CompileOptions {
  userId: string;
  plan: AIActionPlan;
  currentLayoutId?: string | null;
  fallbackTasks?: Task[];
  fallbackWidgets?: WidgetConfig[];
}

interface Dataset {
  tasks: Map<string, Task>;
  layouts: Map<string, LayoutPreset>;
  days: Map<string, DayPlan>;
  events: Map<string, Event>;
  activeLayoutId: string | null;
  warnings: string[];
}

type TaskPatch = {
  title?: string;
  description?: string;
  difficulty?: Task['difficulty'];
  estimateMinutes?: number;
  scheduledBlock?: TimeBlock | null;
  tags?: string[];
  category?: string | null;
  priority?: number;
};

function formatValue(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return 'unchanged';

  if (Array.isArray(value)) {
    return value.length === 0 ? '[]' : value.join(', ');
  }

  if (typeof value === 'object') {
    const withToDate = value as { toDate?: () => Date };
    if (typeof withToDate.toDate === 'function') {
      return withToDate.toDate().toISOString();
    }
    return JSON.stringify(value);
  }

  return String(value);
}

function addFieldDiff(
  fields: PlanDiffField[],
  field: string,
  before: unknown,
  after: unknown,
  force = false
): void {
  const beforeValue = formatValue(before);
  const afterValue = formatValue(after);
  if (!force && beforeValue === afterValue) return;
  fields.push({ field, before: beforeValue, after: afterValue });
}

function mapById<T extends { id: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]));
}

function cloneWidgets(widgets: WidgetConfig[]): WidgetConfig[] {
  return widgets.map((widget) => ({
    ...widget,
    position: { ...widget.position },
    config: { ...widget.config },
  }));
}

function cloneTask(task: Task): Task {
  return {
    ...task,
    tags: [...task.tags],
  };
}

function cloneLayout(layout: LayoutPreset): LayoutPreset {
  return {
    ...layout,
    tags: [...layout.tags],
    widgets: cloneWidgets(layout.widgets),
  };
}

function createTaskFromInput(userId: string, taskId: string, input: CreateTaskInput): Task {
  const now = Timestamp.now();
  return {
    id: taskId,
    userId,
    title: input.title,
    description: input.description ?? '',
    status: 'backlog',
    difficulty: input.difficulty,
    xpReward: DIFFICULTY_XP[input.difficulty],
    estimateMinutes: input.estimateMinutes ?? 30,
    dueDate: null,
    scheduledBlock: input.scheduledBlock ?? null,
    tags: input.tags ?? [],
    category: input.category ?? null,
    priority: input.priority ?? 3,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    source: 'ai',
  };
}

function applyTaskPatch(task: Task, patch: TaskPatch): Task {
  const next: Task = {
    ...task,
    updatedAt: Timestamp.now(),
  };

  if (patch.title !== undefined) next.title = patch.title;
  if (patch.description !== undefined) next.description = patch.description;
  if (patch.difficulty !== undefined) {
    next.difficulty = patch.difficulty;
    next.xpReward = DIFFICULTY_XP[patch.difficulty];
  }
  if (patch.estimateMinutes !== undefined) next.estimateMinutes = patch.estimateMinutes;
  if (patch.scheduledBlock !== undefined) next.scheduledBlock = patch.scheduledBlock;
  if (patch.tags !== undefined) next.tags = patch.tags;
  if (patch.category !== undefined) next.category = patch.category;
  if (patch.priority !== undefined) next.priority = patch.priority;

  return next;
}

function buildDefaultWidgets(): WidgetConfig[] {
  return cloneWidgets(DEFAULT_WIDGETS);
}

function createWidgetFromDefaults(widgetType: WidgetConfig['type']): WidgetConfig {
  const fromDefault = DEFAULT_WIDGETS.find(
    (widget) => widget.type === widgetType || widget.id === widgetType
  );
  if (fromDefault) {
    return {
      ...fromDefault,
      position: { ...fromDefault.position },
      config: { ...fromDefault.config },
    };
  }

  return {
    id: widgetType,
    type: widgetType,
    enabled: true,
    position: { x: 0, y: 0, w: 4, h: 2 },
    config: {},
  };
}

function isSameWidgetFrame(left: WidgetConfig, right: WidgetConfig): boolean {
  return (
    left.enabled === right.enabled &&
    left.position.x === right.position.x &&
    left.position.y === right.position.y &&
    left.position.w === right.position.w &&
    left.position.h === right.position.h
  );
}

function createFallbackLayout(userId: string, layoutId: string): LayoutPreset {
  const now = Timestamp.now();
  return {
    id: layoutId,
    userId,
    name: 'AI Managed Layout',
    description: 'Generated to satisfy AI layout actions.',
    isDefault: true,
    tags: ['ai', 'generated'],
    widgets: buildDefaultWidgets(),
    gridCols: 12,
    gridRowHeight: 86,
    theme: 'solo',
    accentColor: '#7c3aed',
    createdAt: now,
    updatedAt: now,
  };
}

function createFallbackLayoutWithWidgets(
  userId: string,
  layoutId: string,
  widgets?: WidgetConfig[]
): LayoutPreset {
  const fallback = createFallbackLayout(userId, layoutId);
  if (!widgets || widgets.length === 0) return fallback;

  return {
    ...fallback,
    widgets: cloneWidgets(widgets),
  };
}

function isPermissionDeniedError(error: unknown): boolean {
  if (error && typeof error === 'object') {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && code.includes('permission-denied')) {
      return true;
    }
  }

  if (error instanceof Error) {
    return /missing or insufficient permissions|permission[- ]denied/i.test(error.message);
  }

  return false;
}

function buildPath(
  userId: string,
  collectionName: 'tasks' | 'layouts' | 'days' | 'events',
  id: string
) {
  return `users/${userId}/${collectionName}/${id}`;
}

async function loadDataset(
  userId: string,
  currentLayoutId: string | null | undefined,
  includeDaysAndEvents: boolean,
  fallbackTasks: Task[] = [],
  fallbackWidgets: WidgetConfig[] = []
): Promise<Dataset> {
  const warnings: string[] = [];

  let tasks: Task[] = [];
  try {
    const taskSnapshot = await getDocs(
      collection(db, 'users', userId, 'tasks').withConverter(taskConverter)
    );
    tasks = taskSnapshot.docs.map((snapshot) => cloneTask(snapshot.data()));
  } catch (error) {
    if (!isPermissionDeniedError(error)) {
      throw error;
    }

    tasks = fallbackTasks.map((task) => cloneTask(task));
    warnings.push(
      tasks.length > 0
        ? 'Firestore task read denied; preview used local task cache.'
        : 'Firestore task read denied; preview may be incomplete.'
    );
  }

  let layouts: LayoutPreset[] = [];
  try {
    const layoutSnapshot = await getDocs(
      collection(db, 'users', userId, 'layouts').withConverter(layoutPresetConverter)
    );
    layouts = layoutSnapshot.docs.map((snapshot) => cloneLayout(snapshot.data()));
  } catch (error) {
    if (!isPermissionDeniedError(error)) {
      throw error;
    }

    const fallbackLayoutId = currentLayoutId ?? 'local-layout';
    layouts = [createFallbackLayoutWithWidgets(userId, fallbackLayoutId, fallbackWidgets)];
    warnings.push('Firestore layout read denied; preview used local layout cache.');
  }

  let days: DayPlan[] = [];
  let events: Event[] = [];
  if (includeDaysAndEvents) {
    try {
      const daySnapshot = await getDocs(
        collection(db, 'users', userId, 'days').withConverter(dayPlanConverter)
      );
      days = daySnapshot.docs.map((snapshot) => snapshot.data());
    } catch (error) {
      if (!isPermissionDeniedError(error)) {
        throw error;
      }
      warnings.push('Firestore day-plan read denied; clear-all preview excludes day plans.');
    }

    try {
      const eventSnapshot = await getDocs(
        collection(db, 'users', userId, 'events').withConverter(eventConverter)
      );
      events = eventSnapshot.docs.map((snapshot) => snapshot.data());
    } catch (error) {
      if (!isPermissionDeniedError(error)) {
        throw error;
      }
      warnings.push('Firestore event read denied; clear-all preview excludes events.');
    }
  }

  const activeLayoutFromInput =
    currentLayoutId && layouts.some((layout) => layout.id === currentLayoutId)
      ? currentLayoutId
      : null;
  const fallbackLayout = layouts.find((layout) => layout.isDefault) ?? layouts[0] ?? null;

  return {
    tasks: mapById(tasks),
    layouts: mapById(layouts),
    days: mapById(days),
    events: mapById(events),
    activeLayoutId: activeLayoutFromInput ?? fallbackLayout?.id ?? null,
    warnings,
  };
}

async function commitMutations(
  mutations: Array<{ ref: DocumentReference<DocumentData>; value: DocumentData | null }>
): Promise<void> {
  if (mutations.length === 0) return;

  let batch = writeBatch(db);
  let writesInBatch = 0;

  const flush = async () => {
    if (writesInBatch === 0) return;
    await batch.commit();
    batch = writeBatch(db);
    writesInBatch = 0;
  };

  for (const mutation of mutations) {
    if (writesInBatch >= MAX_BATCH_WRITES) {
      await flush();
    }

    if (mutation.value === null) {
      batch.delete(mutation.ref);
    } else {
      batch.set(mutation.ref, mutation.value);
    }
    writesInBatch += 1;
  }

  await flush();
}

function createUndoId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `undo-${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
}

export function parseAIActionPlanJson(input: string): AIActionPlan {
  const parsed = JSON.parse(input) as unknown;
  return AIActionPlanSchema.parse(parsed);
}

export async function compilePlan(options: CompileOptions): Promise<CompiledPlan> {
  const validatedPlan = AIActionPlanSchema.parse(options.plan);
  const includesClearAllAll = validatedPlan.operations.some(
    (action) => action.type === 'clearAllData' && action.payload.scope === 'all'
  );

  const dataset = await loadDataset(
    options.userId,
    options.currentLayoutId,
    includesClearAllAll,
    options.fallbackTasks,
    options.fallbackWidgets
  );
  const tasksCollectionRef = collection(db, 'users', options.userId, 'tasks');
  const layoutsCollectionRef = collection(db, 'users', options.userId, 'layouts');

  const virtualTasks = new Map(dataset.tasks);
  const virtualLayouts = new Map(dataset.layouts);
  const virtualDays = new Map(dataset.days);
  const virtualEvents = new Map(dataset.events);
  let activeLayoutId = dataset.activeLayoutId;

  const mutationByPath = new Map<string, CompiledMutation>();
  const operationDiffs: PlanDiffOperation[] = [];

  const setMutation = (
    ref: DocumentReference<DocumentData>,
    path: string,
    before: DocumentData | null,
    after: DocumentData | null
  ) => {
    const existing = mutationByPath.get(path);
    if (existing) {
      existing.after = after;
      return;
    }

    mutationByPath.set(path, {
      ref,
      path,
      before,
      after,
    });
  };

  const ensureActiveLayout = (): LayoutPreset => {
    if (activeLayoutId) {
      const existing = virtualLayouts.get(activeLayoutId);
      if (existing) return existing;
    }

    const fallback = Array.from(virtualLayouts.values()).find((layout) => layout.isDefault);
    if (fallback) {
      activeLayoutId = fallback.id;
      return fallback;
    }

    const first = Array.from(virtualLayouts.values())[0];
    if (first) {
      activeLayoutId = first.id;
      return first;
    }

    const generatedId = doc(layoutsCollectionRef).id;
    const generatedLayout = createFallbackLayout(options.userId, generatedId);
    virtualLayouts.set(generatedId, generatedLayout);
    activeLayoutId = generatedId;

    setMutation(
      doc(db, buildPath(options.userId, 'layouts', generatedId)),
      buildPath(options.userId, 'layouts', generatedId),
      null,
      generatedLayout
    );

    return generatedLayout;
  };

  for (const action of validatedPlan.operations) {
    const fields: PlanDiffField[] = [];
    const warnings: string[] = [];

    switch (action.type) {
      case 'createTask': {
        const createdTaskId = doc(tasksCollectionRef).id;
        const createdTask = createTaskFromInput(options.userId, createdTaskId, action.payload.task);
        virtualTasks.set(createdTaskId, createdTask);

        setMutation(
          doc(db, buildPath(options.userId, 'tasks', createdTaskId)),
          buildPath(options.userId, 'tasks', createdTaskId),
          null,
          createdTask
        );

        addFieldDiff(fields, 'taskId', '(new)', createdTaskId, true);
        addFieldDiff(fields, 'title', '(none)', createdTask.title, true);
        addFieldDiff(fields, 'difficulty', '(none)', createdTask.difficulty, true);
        addFieldDiff(fields, 'scheduledBlock', '(none)', createdTask.scheduledBlock, true);
        break;
      }

      case 'updateTask': {
        const currentTask = virtualTasks.get(action.payload.taskId);
        if (!currentTask) {
          warnings.push(`Task ${action.payload.taskId} does not exist.`);
          break;
        }

        const nextTask = applyTaskPatch(currentTask, action.payload.updates as TaskPatch);
        virtualTasks.set(currentTask.id, nextTask);
        setMutation(
          doc(db, buildPath(options.userId, 'tasks', currentTask.id)),
          buildPath(options.userId, 'tasks', currentTask.id),
          currentTask,
          nextTask
        );

        addFieldDiff(fields, 'title', currentTask.title, nextTask.title);
        addFieldDiff(fields, 'description', currentTask.description, nextTask.description);
        addFieldDiff(fields, 'difficulty', currentTask.difficulty, nextTask.difficulty);
        addFieldDiff(fields, 'xpReward', currentTask.xpReward, nextTask.xpReward);
        addFieldDiff(
          fields,
          'estimateMinutes',
          currentTask.estimateMinutes,
          nextTask.estimateMinutes
        );
        addFieldDiff(fields, 'scheduledBlock', currentTask.scheduledBlock, nextTask.scheduledBlock);
        addFieldDiff(fields, 'tags', currentTask.tags, nextTask.tags);
        addFieldDiff(fields, 'category', currentTask.category, nextTask.category);
        addFieldDiff(fields, 'priority', currentTask.priority, nextTask.priority);

        if (fields.length === 0) {
          warnings.push('No material field changes detected.');
        }
        break;
      }

      case 'updateTaskStatus': {
        const currentTask = virtualTasks.get(action.payload.taskId);
        if (!currentTask) {
          warnings.push(`Task ${action.payload.taskId} does not exist.`);
          break;
        }

        const nextStatus = action.payload.status;
        const nextCompletedAt =
          nextStatus === 'completed' ? (currentTask.completedAt ?? Timestamp.now()) : null;
        const nextTask: Task = {
          ...currentTask,
          status: nextStatus,
          completedAt: nextCompletedAt,
          updatedAt: Timestamp.now(),
        };

        virtualTasks.set(currentTask.id, nextTask);
        setMutation(
          doc(db, buildPath(options.userId, 'tasks', currentTask.id)),
          buildPath(options.userId, 'tasks', currentTask.id),
          currentTask,
          nextTask
        );

        addFieldDiff(fields, 'status', currentTask.status, nextTask.status, true);
        addFieldDiff(fields, 'completedAt', currentTask.completedAt, nextTask.completedAt);
        break;
      }

      case 'scheduleTask': {
        const currentTask = virtualTasks.get(action.payload.taskId);
        if (!currentTask) {
          warnings.push(`Task ${action.payload.taskId} does not exist.`);
          break;
        }

        const nextTask: Task = {
          ...currentTask,
          scheduledBlock: action.payload.scheduledBlock,
          updatedAt: Timestamp.now(),
        };
        virtualTasks.set(currentTask.id, nextTask);
        setMutation(
          doc(db, buildPath(options.userId, 'tasks', currentTask.id)),
          buildPath(options.userId, 'tasks', currentTask.id),
          currentTask,
          nextTask
        );

        addFieldDiff(
          fields,
          'scheduledBlock',
          currentTask.scheduledBlock,
          action.payload.scheduledBlock,
          true
        );
        break;
      }

      case 'toggleWidget': {
        const currentLayout = ensureActiveLayout();
        const widgetIndex = currentLayout.widgets.findIndex(
          (widget) =>
            widget.type === action.payload.widgetType || widget.id === action.payload.widgetType
        );

        let previousState = 'missing';
        let nextWidgets = cloneWidgets(currentLayout.widgets);
        if (widgetIndex >= 0) {
          previousState = currentLayout.widgets[widgetIndex].enabled ? 'enabled' : 'disabled';
          nextWidgets = nextWidgets.map((widget, index) =>
            index === widgetIndex ? { ...widget, enabled: action.payload.enabled } : widget
          );
        } else {
          nextWidgets.push({
            ...createWidgetFromDefaults(action.payload.widgetType),
            enabled: action.payload.enabled,
          });
        }

        const nextLayout: LayoutPreset = {
          ...currentLayout,
          widgets: nextWidgets,
          updatedAt: Timestamp.now(),
        };

        virtualLayouts.set(currentLayout.id, nextLayout);
        activeLayoutId = currentLayout.id;
        setMutation(
          doc(db, buildPath(options.userId, 'layouts', currentLayout.id)),
          buildPath(options.userId, 'layouts', currentLayout.id),
          currentLayout,
          nextLayout
        );

        addFieldDiff(fields, 'layoutId', currentLayout.id, currentLayout.id, true);
        addFieldDiff(fields, 'widget', action.payload.widgetType, action.payload.widgetType, true);
        addFieldDiff(
          fields,
          'enabled',
          previousState,
          action.payload.enabled ? 'enabled' : 'disabled',
          true
        );
        break;
      }

      case 'updateWidgetFrame': {
        const currentLayout = ensureActiveLayout();
        const widgetIndex = currentLayout.widgets.findIndex(
          (widget) =>
            widget.type === action.payload.widgetType || widget.id === action.payload.widgetType
        );

        const previousWidget =
          widgetIndex >= 0
            ? currentLayout.widgets[widgetIndex]
            : createWidgetFromDefaults(action.payload.widgetType);
        const nextWidget: WidgetConfig = {
          ...previousWidget,
          enabled: action.payload.enabled ?? previousWidget.enabled,
          position: action.payload.frame
            ? {
                ...previousWidget.position,
                ...action.payload.frame,
              }
            : { ...previousWidget.position },
          config: { ...previousWidget.config },
        };

        if (widgetIndex >= 0) {
          const nextWidgets = cloneWidgets(currentLayout.widgets).map((widget, index) =>
            index === widgetIndex ? nextWidget : widget
          );
          const nextLayout: LayoutPreset = {
            ...currentLayout,
            widgets: nextWidgets,
            updatedAt: Timestamp.now(),
          };

          virtualLayouts.set(currentLayout.id, nextLayout);
          activeLayoutId = currentLayout.id;
          setMutation(
            doc(db, buildPath(options.userId, 'layouts', currentLayout.id)),
            buildPath(options.userId, 'layouts', currentLayout.id),
            currentLayout,
            nextLayout
          );
        } else {
          const nextLayout: LayoutPreset = {
            ...currentLayout,
            widgets: [...cloneWidgets(currentLayout.widgets), nextWidget],
            updatedAt: Timestamp.now(),
          };

          virtualLayouts.set(currentLayout.id, nextLayout);
          activeLayoutId = currentLayout.id;
          setMutation(
            doc(db, buildPath(options.userId, 'layouts', currentLayout.id)),
            buildPath(options.userId, 'layouts', currentLayout.id),
            currentLayout,
            nextLayout
          );
        }

        addFieldDiff(fields, 'layoutId', currentLayout.id, currentLayout.id, true);
        addFieldDiff(fields, 'widget', action.payload.widgetType, action.payload.widgetType, true);
        if (action.payload.enabled !== undefined) {
          addFieldDiff(fields, 'enabled', previousWidget.enabled, nextWidget.enabled, true);
        }
        if (action.payload.frame?.x !== undefined) {
          addFieldDiff(fields, 'x', previousWidget.position.x, nextWidget.position.x, true);
        }
        if (action.payload.frame?.y !== undefined) {
          addFieldDiff(fields, 'y', previousWidget.position.y, nextWidget.position.y, true);
        }
        if (action.payload.frame?.w !== undefined) {
          addFieldDiff(fields, 'w', previousWidget.position.w, nextWidget.position.w, true);
        }
        if (action.payload.frame?.h !== undefined) {
          addFieldDiff(fields, 'h', previousWidget.position.h, nextWidget.position.h, true);
        }

        if (widgetIndex >= 0 && isSameWidgetFrame(previousWidget, nextWidget)) {
          warnings.push('No material widget frame changes detected.');
        }
        break;
      }

      case 'setLayoutPreset': {
        const targetLayout = virtualLayouts.get(action.payload.layoutId);
        if (!targetLayout) {
          warnings.push(`Layout ${action.payload.layoutId} does not exist.`);
          break;
        }

        const previousDefaultLayoutId = activeLayoutId ?? '(none)';
        let changed = false;
        for (const [layoutId, layout] of virtualLayouts.entries()) {
          const nextIsDefault = layoutId === action.payload.layoutId;
          if (layout.isDefault === nextIsDefault) {
            continue;
          }

          const updatedLayout: LayoutPreset = {
            ...layout,
            isDefault: nextIsDefault,
            updatedAt: Timestamp.now(),
          };
          virtualLayouts.set(layoutId, updatedLayout);
          setMutation(
            doc(db, buildPath(options.userId, 'layouts', layoutId)),
            buildPath(options.userId, 'layouts', layoutId),
            layout,
            updatedLayout
          );
          changed = true;
        }

        activeLayoutId = action.payload.layoutId;

        addFieldDiff(fields, 'defaultLayoutId', previousDefaultLayoutId, activeLayoutId, true);
        if (!changed) {
          warnings.push('Requested layout is already the default preset.');
        }
        break;
      }

      case 'deleteTask': {
        const task = virtualTasks.get(action.payload.taskId);
        if (!task) {
          warnings.push(`Task ${action.payload.taskId} does not exist.`);
          break;
        }

        virtualTasks.delete(task.id);
        setMutation(
          doc(db, buildPath(options.userId, 'tasks', task.id)),
          buildPath(options.userId, 'tasks', task.id),
          task,
          null
        );

        addFieldDiff(fields, 'taskId', task.id, '(deleted)', true);
        addFieldDiff(fields, 'title', task.title, '(deleted)', true);
        break;
      }

      case 'resetLayout': {
        const currentLayout = ensureActiveLayout();
        const nextLayout: LayoutPreset = {
          ...currentLayout,
          widgets: buildDefaultWidgets(),
          updatedAt: Timestamp.now(),
        };

        virtualLayouts.set(currentLayout.id, nextLayout);
        setMutation(
          doc(db, buildPath(options.userId, 'layouts', currentLayout.id)),
          buildPath(options.userId, 'layouts', currentLayout.id),
          currentLayout,
          nextLayout
        );

        addFieldDiff(fields, 'layoutId', currentLayout.id, currentLayout.id, true);
        addFieldDiff(
          fields,
          'widgetCount',
          currentLayout.widgets.length,
          nextLayout.widgets.length,
          true
        );
        break;
      }

      case 'clearAllData': {
        let deletedTasks = 0;
        let deletedLayouts = 0;
        let deletedDays = 0;
        let deletedEvents = 0;

        if (action.payload.scope === 'tasks' || action.payload.scope === 'all') {
          for (const task of virtualTasks.values()) {
            setMutation(
              doc(db, buildPath(options.userId, 'tasks', task.id)),
              buildPath(options.userId, 'tasks', task.id),
              task,
              null
            );
            deletedTasks += 1;
          }
          virtualTasks.clear();
        }

        if (action.payload.scope === 'layout' || action.payload.scope === 'all') {
          for (const layout of virtualLayouts.values()) {
            setMutation(
              doc(db, buildPath(options.userId, 'layouts', layout.id)),
              buildPath(options.userId, 'layouts', layout.id),
              layout,
              null
            );
            deletedLayouts += 1;
          }
          virtualLayouts.clear();
          activeLayoutId = null;
        }

        if (action.payload.scope === 'all') {
          for (const day of virtualDays.values()) {
            setMutation(
              doc(db, buildPath(options.userId, 'days', day.id)),
              buildPath(options.userId, 'days', day.id),
              day,
              null
            );
            deletedDays += 1;
          }
          virtualDays.clear();

          for (const event of virtualEvents.values()) {
            setMutation(
              doc(db, buildPath(options.userId, 'events', event.id)),
              buildPath(options.userId, 'events', event.id),
              event,
              null
            );
            deletedEvents += 1;
          }
          virtualEvents.clear();
        }

        addFieldDiff(fields, 'scope', action.payload.scope, action.payload.scope, true);
        addFieldDiff(fields, 'tasksDeleted', 0, deletedTasks, true);
        addFieldDiff(fields, 'layoutsDeleted', 0, deletedLayouts, true);
        if (action.payload.scope === 'all') {
          addFieldDiff(fields, 'daysDeleted', 0, deletedDays, true);
          addFieldDiff(fields, 'eventsDeleted', 0, deletedEvents, true);
        }

        if (deletedTasks + deletedLayouts + deletedDays + deletedEvents === 0) {
          warnings.push('No matching documents were found to clear.');
        }
        break;
      }

      default: {
        const _exhaustive: never = action;
        throw new Error(`Unsupported action: ${String(_exhaustive)}`);
      }
    }

    operationDiffs.push({
      id: action.id,
      type: action.type,
      title: action.reason,
      destructive: action.requiresConfirmation,
      fields,
      warnings,
    });
  }

  const mutations = Array.from(mutationByPath.values());
  const summary = mutations.reduce(
    (acc, mutation) => {
      if (mutation.before === null && mutation.after !== null) {
        acc.create += 1;
      } else if (mutation.before !== null && mutation.after === null) {
        acc.delete += 1;
      } else {
        acc.update += 1;
      }
      return acc;
    },
    { create: 0, update: 0, delete: 0 }
  );

  return {
    plan: validatedPlan,
    preview: {
      version: ACTION_DSL_VERSION,
      title: validatedPlan.title,
      rationale: validatedPlan.rationale,
      warnings: dataset.warnings,
      operationCount: validatedPlan.operations.length,
      destructiveCount: validatedPlan.operations.filter(
        (operation) => operation.requiresConfirmation
      ).length,
      summary,
      operations: operationDiffs,
      generatedAtMs: Date.now(),
    },
    mutations,
  };
}

export async function applyCompiledPlan(
  userId: string,
  compiled: CompiledPlan
): Promise<UndoEntry> {
  const writes = compiled.mutations.map((mutation) => ({
    ref: mutation.ref,
    value: mutation.after,
  }));

  await commitMutations(writes);

  const undoEntry: UndoEntry = {
    id: createUndoId(),
    planTitle: compiled.plan.title,
    createdAtMs: Date.now(),
    mutations: compiled.mutations.map((mutation) => ({
      path: mutation.path,
      before: mutation.before,
    })),
  };

  try {
    await eventRepository.create(userId, {
      type: 'ai_plan_applied',
      source: 'ai',
      data: {
        title: compiled.plan.title,
        operationCount: compiled.plan.operations.length,
        destructiveCount: compiled.plan.operations.filter(
          (operation) => operation.requiresConfirmation
        ).length,
      },
    });
  } catch {
    // Event logging should never block successful mutation commits.
  }

  return undoEntry;
}

export async function undoAppliedPlan(userId: string, undoEntry: UndoEntry): Promise<void> {
  const writes = undoEntry.mutations.map((mutation) => ({
    ref: doc(db, mutation.path),
    value: mutation.before,
  }));

  await commitMutations(writes);

  try {
    await eventRepository.create(userId, {
      type: 'ai_plan_undone',
      source: 'ai',
      data: {
        title: undoEntry.planTitle,
        restoredDocuments: undoEntry.mutations.length,
      },
    });
  } catch {
    // Event logging should not fail undo behavior.
  }
}
