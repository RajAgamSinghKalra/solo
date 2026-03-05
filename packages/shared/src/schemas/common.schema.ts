import { z } from 'zod';

export const TimestampLikeSchema = z.custom<unknown>(
  (value) => {
    if (value instanceof Date) return true;
    if (typeof value !== 'object' || value === null) return false;

    const data = value as Record<string, unknown>;
    const hasSeconds = typeof data.seconds === 'number';
    const hasNanoseconds = typeof data.nanoseconds === 'number';
    const hasToDate = typeof data.toDate === 'function';

    return (hasSeconds && hasNanoseconds) || hasToDate;
  },
  { message: 'Expected Firestore Timestamp-like value' }
);

export const NonEmptyStringSchema = z.string().min(1);
