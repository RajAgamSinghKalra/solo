import type {
  DocumentData,
  FirestoreDataConverter,
  PartialWithFieldValue,
  QueryDocumentSnapshot,
  SetOptions,
  SnapshotOptions,
  WithFieldValue,
} from 'firebase/firestore';
import { z } from 'zod';
import { DayPlanSchema, type DayPlan } from '../types/dayplan.types';
import { EventSchema, type Event } from '../types/event.types';
import { LayoutPresetSchema, type LayoutPreset } from '../types/layout.types';
import { TaskSchema, type Task } from '../types/task.types';
import { UserProfileSchema, type UserProfile } from '../types/user.types';

type ConverterOptions<T extends Record<string, unknown>> = {
  idField?: keyof T & string;
  injectDocumentId?: boolean;
};

function stripDocumentId<T extends Record<string, unknown>>(
  value: T,
  idField?: keyof T & string
): Record<string, unknown> {
  if (!idField) return value;
  if (!(idField in value)) return value;

  const mutable = { ...value };
  delete mutable[idField];
  return mutable;
}

function parseWithSchema<T>(schema: z.ZodType<T>, input: unknown, context: string): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const details = result.error.issues.map((issue) => issue.path.join('.') || 'root').join(', ');
  throw new Error(`Invalid ${context} Firestore data (${details})`);
}

export function createFirestoreConverter<T extends Record<string, unknown>>(
  schema: z.ZodType<T>,
  options: ConverterOptions<T> = {}
): FirestoreDataConverter<T> {
  const { idField, injectDocumentId = Boolean(idField) } = options;
  const toFirestore: FirestoreDataConverter<T>['toFirestore'] = (
    modelObject: WithFieldValue<T> | PartialWithFieldValue<T>,
    _options?: SetOptions
  ) => {
    const writeData = stripDocumentId(modelObject as T, idField);
    return writeData as DocumentData;
  };

  return {
    toFirestore,
    fromFirestore(snapshot: QueryDocumentSnapshot, snapshotOptions?: SnapshotOptions): T {
      const raw = snapshot.data(snapshotOptions);
      const value = injectDocumentId
        ? ({ ...raw, [idField as string]: snapshot.id } as Record<string, unknown>)
        : raw;

      return parseWithSchema(schema, value, 'document');
    },
  };
}

export const userProfileConverter = createFirestoreConverter<UserProfile>(UserProfileSchema, {
  injectDocumentId: false,
});

export const taskConverter = createFirestoreConverter<Task>(TaskSchema, {
  idField: 'id',
});

export const dayPlanConverter = createFirestoreConverter<DayPlan>(DayPlanSchema, {
  idField: 'id',
});

export const layoutPresetConverter = createFirestoreConverter<LayoutPreset>(LayoutPresetSchema, {
  idField: 'id',
});

export const eventConverter = createFirestoreConverter<Event>(EventSchema, {
  idField: 'id',
});
