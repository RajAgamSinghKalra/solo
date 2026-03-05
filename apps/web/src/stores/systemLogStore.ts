import { create } from 'zustand';

export type LogTone = 'neutral' | 'success' | 'warning' | 'error' | 'accent';
export type RuntimeLogSource = 'observability' | 'analytics' | 'performance' | 'runtime';

export interface RuntimeLogEntry {
  id: string;
  label: string;
  detail: string;
  timestampMs: number;
  tone: LogTone;
  source: RuntimeLogSource;
}

interface AddRuntimeEntryInput {
  id?: string;
  label: string;
  detail: string;
  timestampMs?: number;
  tone?: LogTone;
  source: RuntimeLogSource;
}

interface SystemLogState {
  runtimeEntries: RuntimeLogEntry[];
  addRuntimeEntry: (entry: AddRuntimeEntryInput) => void;
  clearRuntimeEntries: () => void;
}

const MAX_RUNTIME_LOG_ENTRIES = 50;

function createRuntimeEntryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `runtime-log-${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
}

export const useSystemLogStore = create<SystemLogState>((set) => ({
  runtimeEntries: [],

  addRuntimeEntry: (entry) =>
    set((state) => {
      const runtimeEntry: RuntimeLogEntry = {
        id: entry.id ?? createRuntimeEntryId(),
        label: entry.label,
        detail: entry.detail,
        timestampMs: entry.timestampMs ?? Date.now(),
        tone: entry.tone ?? 'neutral',
        source: entry.source,
      };

      return {
        runtimeEntries: [runtimeEntry, ...state.runtimeEntries].slice(0, MAX_RUNTIME_LOG_ENTRIES),
      };
    }),

  clearRuntimeEntries: () => set({ runtimeEntries: [] }),
}));
