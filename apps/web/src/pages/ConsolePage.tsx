import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Responsive, WidthProvider, type Layout, type Layouts } from 'react-grid-layout';
import { motion } from 'framer-motion';
import { Keyboard, LayoutDashboard, RotateCcw } from 'lucide-react';
import { z } from 'zod';
import { useAuthStore } from '@/stores/authStore';
import { useLayoutStore } from '@/stores/layoutStore';
import { layoutRepository } from '@/lib/repositories/layoutRepository';
import { BaseWidget } from '@/components/widgets/framework/BaseWidget';
import {
  builtInWidgets,
  createDefaultWidgetConfigs,
  getWidgetDefinition,
} from '@/components/widgets/framework/widgetRegistry';
import type { WidgetConfig } from '@shared/types/layout.types';
import { WidgetConfigSchema } from '@shared/types/layout.types';
import { Button } from '@ui/components/Button';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';

const ResponsiveGridLayout = WidthProvider(Responsive);

const LAYOUT_COLS = {
  lg: 12,
  md: 8,
  sm: 4,
  xs: 2,
} as const;

const STORAGE_PREFIX = 'solo:widget-layout:v1';
const CACHED_WIDGETS_SCHEMA = z.array(WidgetConfigSchema);

function getLayoutStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}:${userId}`;
}

function normalizeWidgetConfigs(widgets: WidgetConfig[]): WidgetConfig[] {
  const defaults = createDefaultWidgetConfigs();
  const widgetsById = new Map(widgets.map((widget) => [widget.id, widget]));

  return defaults.map((baseWidget) => {
    const incomingWidget = widgetsById.get(baseWidget.id);
    if (!incomingWidget) return baseWidget;

    return {
      ...baseWidget,
      enabled: incomingWidget.enabled,
      position: { ...incomingWidget.position },
      config: { ...incomingWidget.config },
    };
  });
}

function isTypingTarget(element: EventTarget | null): boolean {
  if (!(element instanceof HTMLElement)) return false;
  if (element.isContentEditable) return true;

  const tag = element.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select';
}

function toLayoutItem(widget: WidgetConfig, cols: number): Layout {
  const definition = getWidgetDefinition(widget.id);
  const minW = Math.min(definition?.minW ?? 1, cols);
  const minH = definition?.minH ?? 1;
  const width = Math.min(Math.max(widget.position.w, minW), cols);
  const x = Math.max(0, Math.min(widget.position.x, cols - width));
  const y = Math.max(0, widget.position.y);

  return {
    i: widget.id,
    x,
    y,
    w: width,
    h: Math.max(widget.position.h, minH),
    minW,
    minH,
  };
}

function toStackedLayout(widgets: WidgetConfig[], cols: number): Layout[] {
  let cursorY = 0;

  return widgets.map((widget) => {
    const definition = getWidgetDefinition(widget.id);
    const minW = Math.min(definition?.minW ?? 1, cols);
    const minH = definition?.minH ?? 1;
    const item: Layout = {
      i: widget.id,
      x: 0,
      y: cursorY,
      w: cols,
      h: Math.max(widget.position.h, minH),
      minW,
      minH,
    };
    cursorY += item.h;
    return item;
  });
}

export const ConsolePage: React.FC = () => {
  const { user } = useAuthStore();
  const {
    widgets,
    currentPresetId,
    layoutVersion,
    isHydrated,
    isDragging,
    setDragging,
    hydrateLayout,
    applyGridLayout,
    setWidgetEnabled,
    resetLayout,
  } = useLayoutStore();

  const widgetRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const createInFlightRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPersistedVersionRef = useRef(0);

  const availableWidgets = useMemo(
    () =>
      builtInWidgets
        .map((widgetId) => getWidgetDefinition(widgetId))
        .filter((definition): definition is NonNullable<typeof definition> => Boolean(definition)),
    []
  );

  const activeWidgets = useMemo(
    () =>
      widgets.filter((widget) => {
        const definition = getWidgetDefinition(widget.id);
        return widget.enabled && Boolean(definition);
      }),
    [widgets]
  );

  const activeWidgetOrder = useMemo(
    () => activeWidgets.map((widget) => widget.id),
    [activeWidgets]
  );

  const responsiveLayouts = useMemo<Layouts>(
    () => ({
      lg: activeWidgets.map((widget) => toLayoutItem(widget, LAYOUT_COLS.lg)),
      md: activeWidgets.map((widget) => toLayoutItem(widget, LAYOUT_COLS.md)),
      sm: toStackedLayout(activeWidgets, LAYOUT_COLS.sm),
      xs: toStackedLayout(activeWidgets, LAYOUT_COLS.xs),
    }),
    [activeWidgets]
  );

  const focusWidget = useCallback((widgetId: string) => {
    const widget = widgetRefs.current[widgetId];
    if (!widget) return;

    widget.focus({ preventScroll: true });
    widget.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);

  const persistLayoutToLocalStorage = useCallback(
    (nextWidgets: WidgetConfig[]) => {
      if (!user) return;
      localStorage.setItem(getLayoutStorageKey(user.uid), JSON.stringify(nextWidgets));
    },
    [user]
  );

  const ensureDefaultLayoutExists = useCallback(
    async (userId: string) => {
      if (createInFlightRef.current) return;

      createInFlightRef.current = true;
      const defaults = createDefaultWidgetConfigs();

      try {
        const createdLayout = await layoutRepository.create(userId, {
          name: 'Main Console',
          description: 'Default synced widget layout for the Solo Console main view.',
          isDefault: true,
          tags: ['default', 'console'],
          widgets: defaults,
          gridCols: 12,
          gridRowHeight: 86,
          theme: 'solo',
          accentColor: '#7c3aed',
        });

        hydrateLayout(defaults, createdLayout.id);
        persistLayoutToLocalStorage(defaults);
      } catch (error) {
        console.error('Failed to create default console layout', error);
      } finally {
        createInFlightRef.current = false;
      }
    },
    [hydrateLayout, persistLayoutToLocalStorage]
  );

  useEffect(() => {
    if (!user) return;

    const storageKey = getLayoutStorageKey(user.uid);
    lastPersistedVersionRef.current = 0;

    const cached = localStorage.getItem(storageKey);
    if (cached) {
      try {
        const parsed = CACHED_WIDGETS_SCHEMA.safeParse(JSON.parse(cached));
        if (parsed.success) {
          hydrateLayout(normalizeWidgetConfigs(parsed.data), null);
        }
      } catch {
        // Ignore invalid cache payload and fall back to remote.
      }
    }

    const unsubscribe = layoutRepository.subscribe(
      user.uid,
      (layouts) => {
        const defaultLayout = layouts.find((layout) => layout.isDefault) ?? layouts[0];

        if (!defaultLayout) {
          void ensureDefaultLayoutExists(user.uid);
          return;
        }

        const normalizedWidgets = normalizeWidgetConfigs(defaultLayout.widgets);
        hydrateLayout(normalizedWidgets, defaultLayout.id);
        persistLayoutToLocalStorage(normalizedWidgets);
      },
      {
        orderByUpdatedAt: 'desc',
        limit: 100,
      }
    );

    return () => unsubscribe();
  }, [user, hydrateLayout, ensureDefaultLayoutExists, persistLayoutToLocalStorage]);

  useEffect(() => {
    if (!user || !isHydrated) return;
    if (layoutVersion <= lastPersistedVersionRef.current || !currentPresetId) return;

    const normalizedWidgets = normalizeWidgetConfigs(widgets);
    persistLayoutToLocalStorage(normalizedWidgets);

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = setTimeout(() => {
      const persist = async () => {
        try {
          await layoutRepository.update(user.uid, currentPresetId, { widgets: normalizedWidgets });

          lastPersistedVersionRef.current = layoutVersion;
        } catch (error) {
          console.error('Failed to persist widget layout', error);
        }
      };

      void persist();
    }, 450);

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [user, widgets, isHydrated, layoutVersion, currentPresetId, persistLayoutToLocalStorage]);

  const commitGridLayout = useCallback(
    (layout: Layout[]) => {
      applyGridLayout(
        layout.map((item) => ({
          i: item.i,
          x: item.x,
          y: item.y,
          w: item.w,
          h: item.h,
        }))
      );
    },
    [applyGridLayout]
  );

  const handleKeyboardNavigation = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (isTypingTarget(event.target)) return;

      if (event.altKey && /^[1-9]$/.test(event.key)) {
        const index = Number(event.key) - 1;
        const targetId = activeWidgetOrder[index];
        if (!targetId) return;

        event.preventDefault();
        focusWidget(targetId);
        return;
      }

      const activeElement = document.activeElement as HTMLElement | null;
      const focusedWidgetId = activeElement
        ?.closest<HTMLElement>('[data-widget-id]')
        ?.getAttribute('data-widget-id');
      if (!focusedWidgetId) return;

      const currentIndex = activeWidgetOrder.indexOf(focusedWidgetId);
      if (currentIndex < 0) return;

      let nextIndex = currentIndex;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        nextIndex = (currentIndex + 1) % activeWidgetOrder.length;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        nextIndex = (currentIndex - 1 + activeWidgetOrder.length) % activeWidgetOrder.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = activeWidgetOrder.length - 1;
      } else {
        return;
      }

      event.preventDefault();
      const nextWidgetId = activeWidgetOrder[nextIndex];
      if (nextWidgetId) {
        focusWidget(nextWidgetId);
      }
    },
    [activeWidgetOrder, focusWidget]
  );

  return (
    <div className="space-y-4" onKeyDown={handleKeyboardNavigation}>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="widget-shell rounded-2xl px-4 py-4 sm:px-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-text-primary inline-flex items-center gap-2 text-3xl font-semibold tracking-[0.08em]">
              <LayoutDashboard size={18} />
              Widget Console
            </h1>
            <p className="text-text-dim mt-1 text-xs uppercase tracking-[0.1em]">
              Drag, resize, and configure your mission workspace
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="border-border-subtle/80 bg-bg-elevated/55 text-text-muted inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px]">
              <Keyboard size={12} />
              Alt+1..{activeWidgetOrder.length}
            </div>
            <Button variant="ghost" size="sm" onClick={resetLayout}>
              <RotateCcw size={14} />
              Reset Layout
            </Button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {availableWidgets.map((definition) => {
            const widget = widgets.find((item) => item.id === definition.id);
            const enabled = widget?.enabled ?? false;
            return (
              <button
                key={definition.id}
                type="button"
                onClick={() => setWidgetEnabled(definition.id, !enabled)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                  enabled
                    ? 'border-accent-secondary/50 bg-accent-secondary/16 text-accent-secondary'
                    : 'border-border-subtle/70 bg-bg-elevated/45 text-text-dim hover:text-text-secondary'
                }`}
              >
                {definition.title}
              </button>
            );
          })}
        </div>
      </motion.div>

      <ResponsiveGridLayout
        className={`layout ${isDragging ? 'select-none' : ''}`}
        layouts={responsiveLayouts}
        breakpoints={{ lg: 1200, md: 900, sm: 640, xs: 0 }}
        cols={LAYOUT_COLS}
        rowHeight={86}
        margin={[14, 14]}
        containerPadding={[0, 0]}
        isDraggable
        isResizable
        compactType="vertical"
        draggableHandle=".widget-drag-handle"
        onDragStart={() => setDragging(true)}
        onResizeStart={() => setDragging(true)}
        onDragStop={(layout) => {
          setDragging(false);
          commitGridLayout(layout);
        }}
        onResizeStop={(layout) => {
          setDragging(false);
          commitGridLayout(layout);
        }}
      >
        {activeWidgets.map((widget, index) => {
          const definition = getWidgetDefinition(widget.id);
          if (!definition) return null;

          const WidgetComponent = definition.component;
          return (
            <div
              key={widget.id}
              className="widget-container animate-fade-in h-full"
              style={{
                animationDelay: `${Math.min(index * 40, 160)}ms`,
                animationFillMode: 'both',
              }}
            >
              <BaseWidget
                ref={(element) => {
                  widgetRefs.current[widget.id] = element;
                }}
                widgetId={widget.id}
                title={definition.title}
                subtitle={definition.description}
              >
                <WidgetComponent />
              </BaseWidget>
            </div>
          );
        })}
      </ResponsiveGridLayout>
    </div>
  );
};
