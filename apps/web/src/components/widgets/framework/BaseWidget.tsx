import React from 'react';
import { GripVertical } from 'lucide-react';
import { cn } from '@ui/lib/utils';

interface BaseWidgetProps {
  widgetId: string;
  title: string;
  subtitle?: string;
  className?: string;
  children: React.ReactNode;
  onFocus?: () => void;
}

export const BaseWidget = React.forwardRef<HTMLDivElement, BaseWidgetProps>(
  ({ widgetId, title, subtitle, className, children, onFocus }, ref) => {
    return (
      <div
        ref={ref}
        data-widget-id={widgetId}
        tabIndex={0}
        onFocus={onFocus}
        className={cn(
          'focus-visible:ring-accent-secondary/60 focus-visible:ring-offset-bg-canvas h-full rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
          className
        )}
      >
        <div className="border-border-subtle/75 bg-bg-elevated/68 mb-2 flex items-center justify-between rounded-xl border px-3 py-2">
          <div className="min-w-0">
            <p className="text-text-secondary truncate text-[11px] font-semibold uppercase tracking-[0.08em]">
              {title}
            </p>
            {subtitle ? (
              <p className="text-text-dim truncate text-[10px] leading-tight">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Drag ${title}`}
            className="widget-drag-handle text-text-dim hover:text-accent-secondary inline-flex cursor-grab items-center rounded-lg border border-transparent px-1.5 py-0.5 transition-colors active:cursor-grabbing"
          >
            <GripVertical size={14} />
          </button>
        </div>
        <div className="h-[calc(100%-2.5rem)] will-change-transform">{children}</div>
      </div>
    );
  }
);

BaseWidget.displayName = 'BaseWidget';
