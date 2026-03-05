import { z } from 'zod';
import { TimestampLikeSchema } from '../schemas/common.schema';

export const EventTypeSchema = z.string().min(1).max(100);
export type EventType = z.infer<typeof EventTypeSchema>;

export const EventPayloadSchema = z.record(z.unknown());
export type EventPayload = z.infer<typeof EventPayloadSchema>;

export const EventSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  type: EventTypeSchema,
  timestamp: TimestampLikeSchema,
  data: EventPayloadSchema.optional(),
  source: z.enum(['system', 'user', 'ai']),
});
export type Event = z.infer<typeof EventSchema>;
