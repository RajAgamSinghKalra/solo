import { create } from 'zustand';
import type { WidgetConfig } from '@shared/types/layout.types';
import { DEFAULT_WIDGETS } from '@shared/constants/defaults';

interface GridPosition {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface LayoutState {
  widgets: WidgetConfig[];
  currentPresetId: string | null;
  isDragging: boolean;
  layoutVersion: number;
  isHydrated: boolean;

  setDragging: (isDragging: boolean) => void;
  setCurrentPresetId: (presetId: string | null) => void;
  hydrateLayout: (widgets: WidgetConfig[], presetId?: string | null) => void;
  applyGridLayout: (items: GridPosition[]) => void;
  toggleWidget: (id: string) => void;
  setWidgetEnabled: (id: string, enabled: boolean) => void;
  resetLayout: () => void;
}

function cloneDefaultWidgets(): WidgetConfig[] {
  return DEFAULT_WIDGETS.map((widget) => ({
    ...widget,
    position: { ...widget.position },
    config: { ...widget.config },
  }));
}

export const useLayoutStore = create<LayoutState>((set) => ({
  widgets: cloneDefaultWidgets(),
  currentPresetId: null,
  isDragging: false,
  layoutVersion: 0,
  isHydrated: false,

  setDragging: (isDragging) => set({ isDragging }),

  setCurrentPresetId: (presetId) => set({ currentPresetId: presetId }),

  hydrateLayout: (widgets, presetId = null) =>
    set({
      widgets: widgets.map((widget) => ({
        ...widget,
        position: { ...widget.position },
        config: { ...widget.config },
      })),
      currentPresetId: presetId,
      layoutVersion: 0,
      isHydrated: true,
    }),

  applyGridLayout: (items) =>
    set((state) => {
      const positionById = new Map(items.map((item) => [item.i, item]));
      let changed = false;

      const widgets = state.widgets.map((widget) => {
        const position = positionById.get(widget.id);
        if (!position) return widget;

        const nextPosition = {
          x: position.x,
          y: position.y,
          w: position.w,
          h: position.h,
        };

        if (
          widget.position.x === nextPosition.x &&
          widget.position.y === nextPosition.y &&
          widget.position.w === nextPosition.w &&
          widget.position.h === nextPosition.h
        ) {
          return widget;
        }

        changed = true;
        return { ...widget, position: nextPosition };
      });

      if (!changed) return state;
      return { widgets, layoutVersion: state.layoutVersion + 1 };
    }),

  toggleWidget: (id) =>
    set((state) => ({
      widgets: state.widgets.map((widget) =>
        widget.id === id ? { ...widget, enabled: !widget.enabled } : widget
      ),
      layoutVersion: state.layoutVersion + 1,
    })),

  setWidgetEnabled: (id, enabled) =>
    set((state) => {
      const current = state.widgets.find((widget) => widget.id === id);
      if (!current || current.enabled === enabled) return state;

      return {
        widgets: state.widgets.map((widget) =>
          widget.id === id ? { ...widget, enabled } : widget
        ),
        layoutVersion: state.layoutVersion + 1,
      };
    }),

  resetLayout: () =>
    set((state) => ({
      widgets: cloneDefaultWidgets(),
      layoutVersion: state.layoutVersion + 1,
    })),
}));
