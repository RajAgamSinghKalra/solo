import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, AlertTriangle, Clock3, Radio, Server } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@ui/components/Card';
import { useAuthStore } from '@/stores/authStore';
import { useSyncStore } from '@/stores/syncStore';
import { useTaskStore } from '@/stores/taskStore';
import { useSystemLogStore, type LogTone } from '@/stores/systemLogStore';
import { eventRepository } from '@/lib/repositories/eventRepository';
import type { Event } from '@shared/types/event.types';

interface LogEntry {
  id: string;
  label: string;
  detail: string;
  timestampMs: number;
  tone: LogTone;
}

function toTimestampMs(value: unknown): number {
  if (value instanceof Date) return value.getTime();

  if (typeof value === 'object' && value !== null) {
    const asRecord = value as {
      seconds?: number;
      toDate?: () => Date;
    };

    if (typeof asRecord.toDate === 'function') {
      return asRecord.toDate().getTime();
    }
    if (typeof asRecord.seconds === 'number') {
      return asRecord.seconds * 1000;
    }
  }

  return Date.now();
}

function toRelativeTime(timestampMs: number): string {
  const deltaSeconds = Math.max(1, Math.round((Date.now() - timestampMs) / 1000));
  if (deltaSeconds < 60) return `${deltaSeconds}s ago`;
  if (deltaSeconds < 3600) return `${Math.round(deltaSeconds / 60)}m ago`;
  if (deltaSeconds < 86400) return `${Math.round(deltaSeconds / 3600)}h ago`;
  return `${Math.round(deltaSeconds / 86400)}d ago`;
}

function prettifyEventType(type: string): string {
  return type
    .replace(/[_-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function getLogTone(type: string): LogTone {
  const normalized = type.toLowerCase();
  if (normalized.includes('error') || normalized.includes('fail')) return 'error';
  if (normalized.includes('warn')) return 'warning';
  if (normalized.includes('complete') || normalized.includes('success')) return 'success';
  if (normalized.includes('sync') || normalized.includes('connect')) return 'accent';
  return 'neutral';
}

const toneStyles: Record<LogTone, string> = {
  neutral: 'border-border-subtle/50 bg-bg-elevated/40 text-text-secondary',
  success: 'border-state-success/40 bg-state-success/10 text-state-success',
  warning: 'border-state-warning/40 bg-state-warning/10 text-state-warning',
  error: 'border-state-error/40 bg-state-error/10 text-state-error',
  accent: 'border-accent-secondary/40 bg-accent-secondary/10 text-accent-secondary',
};

export const SystemLogWidget: React.FC = () => {
  const [events, setEvents] = useState<Event[]>([]);
  const { user } = useAuthStore();
  const { status, listenerCount, pendingWrites, lastSyncedAt, error } = useSyncStore();
  const { tasks } = useTaskStore();
  const runtimeEntries = useSystemLogStore((state) => state.runtimeEntries);

  useEffect(() => {
    if (!user) {
      setEvents([]);
      return;
    }

    return eventRepository.subscribe(user.uid, setEvents, { limit: 25, orderByTimestamp: 'desc' });
  }, [user]);

  const entries = useMemo<LogEntry[]>(() => {
    const syncedAt = lastSyncedAt ?? Date.now();

    const systemEntries: LogEntry[] = [
      {
        id: 'sync-status',
        label: `Sync Status: ${status.toUpperCase()}`,
        detail: `${listenerCount} active listener${listenerCount === 1 ? '' : 's'}`,
        timestampMs: syncedAt,
        tone: status === 'error' ? 'error' : status === 'offline' ? 'warning' : 'accent',
      },
      {
        id: 'task-snapshot',
        label: 'Task Snapshot Refreshed',
        detail: `${tasks.length} quest${tasks.length === 1 ? '' : 's'} in memory`,
        timestampMs: Date.now() - 5_000,
        tone: 'neutral',
      },
    ];

    if (pendingWrites) {
      systemEntries.push({
        id: 'pending-writes',
        label: 'Pending Writes',
        detail: 'Local changes queued for upload',
        timestampMs: Date.now() - 2_000,
        tone: 'warning',
      });
    }

    if (error) {
      systemEntries.push({
        id: 'sync-error',
        label: 'Sync Engine Error',
        detail: error,
        timestampMs: Date.now() - 1_000,
        tone: 'error',
      });
    }

    const eventEntries: LogEntry[] = events.map((event) => ({
      id: event.id,
      label: prettifyEventType(event.type),
      detail: `${event.source.toUpperCase()} event`,
      timestampMs: toTimestampMs(event.timestamp),
      tone: getLogTone(event.type),
    }));

    const runtimeLogEntries: LogEntry[] = runtimeEntries.map((entry) => ({
      id: entry.id,
      label: entry.label,
      detail: `[${entry.source}] ${entry.detail}`,
      timestampMs: entry.timestampMs,
      tone: entry.tone,
    }));

    return [...runtimeLogEntries, ...eventEntries, ...systemEntries]
      .sort((a, b) => b.timestampMs - a.timestampMs)
      .slice(0, 14);
  }, [
    events,
    error,
    lastSyncedAt,
    listenerCount,
    pendingWrites,
    runtimeEntries,
    status,
    tasks.length,
  ]);

  return (
    <Card glow className="flex h-full min-h-[280px] flex-col">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Activity size={16} className="text-accent-secondary" />
          <CardTitle>System Log</CardTitle>
        </div>
        <div className="text-text-muted inline-flex items-center gap-1.5 font-mono text-[11px]">
          <Radio size={12} className="animate-pulse" />
          LIVE
        </div>
      </CardHeader>

      <CardContent className="min-h-0 flex-1 overflow-hidden pt-3">
        <div className="h-full space-y-2 overflow-y-auto pr-1">
          <AnimatePresence initial={false}>
            {entries.map((entry, index) => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.18) }}
                className={`rounded-lg border px-3 py-2 ${toneStyles[entry.tone]}`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-semibold uppercase tracking-wide">
                    {entry.label}
                  </p>
                  <span className="text-text-dim shrink-0 font-mono text-[10px]">
                    {toRelativeTime(entry.timestampMs)}
                  </span>
                </div>
                <div className="text-text-muted flex items-center gap-1.5 text-[11px]">
                  {entry.tone === 'error' ? (
                    <AlertTriangle size={12} />
                  ) : entry.tone === 'accent' ? (
                    <Server size={12} />
                  ) : (
                    <Clock3 size={12} />
                  )}
                  <span className="truncate">{entry.detail}</span>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </CardContent>
    </Card>
  );
};
