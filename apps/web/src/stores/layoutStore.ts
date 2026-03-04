import { create } from 'zustand';
import type { WidgetConfig } from '@shared/types/layout.types';
import { DEFAULT_WIDGETS } from '@shared/constants/defaults';

interface LayoutState {
  widgets: WidgetConfig[];
  currentPreset: string;
  isDragging: boolean;

  setWidgets: (widgets: WidgetConfig[]) => void;
  updateWidgetPosition: (
    id: string,
    position: { x: number; y: number; w: number; h: number }
  ) => void;
  toggleWidget: (id: string) => void;
  setPreset: (preset: string) => void;
  setDragging: (isDragging: boolean) => void;
  resetLayout: () => void;
}

export const useLayoutStore = create<LayoutState>((set, get) => ({
  widgets: DEFAULT_WIDGETS,
  currentPreset: 'solo',
  isDragging: false,

  setWidgets: (widgets) => set({ widgets }),

  updateWidgetPosition: (id, position) =>
    set((state) => ({
      widgets: state.widgets.map((w) => (w.id === id ? { ...w, position } : w)),
    })),

  toggleWidget: (id) =>
    set((state) => ({
      widgets: state.widgets.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w)),
    })),

  setPreset: (preset) => set({ currentPreset: preset }),

  setDragging: (isDragging) => set({ isDragging }),

  resetLayout: () => set({ widgets: DEFAULT_WIDGETS, currentPreset: 'solo' }),
}));
