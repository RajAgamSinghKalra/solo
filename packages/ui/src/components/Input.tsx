import React from 'react';
import { cn } from '../lib/utils';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, id, ...props }, ref) => {
    return (
      <div className="space-y-1.5">
        {label && (
          <label
            htmlFor={id}
            className="text-text-muted block text-xs font-semibold uppercase tracking-[0.08em]"
          >
            {label}
          </label>
        )}
        <input
          id={id}
          ref={ref}
          className={cn(
            'border-border-strong/70 bg-bg-canvas/85 text-text-primary shadow-inner-panel placeholder:text-text-dim focus:border-accent-secondary/55 focus:ring-accent-secondary/20 w-full rounded-xl border px-3 py-2.5 text-sm transition-colors duration-200 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60',
            error &&
              'border-state-error/50 text-state-error placeholder:text-state-error/70 focus:border-state-error/70 focus:ring-state-error/20',
            className
          )}
          {...props}
        />
        {error && <p className="text-state-error mt-1 text-xs">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, id, ...props }, ref) => {
    return (
      <div className="space-y-1.5">
        {label && (
          <label
            htmlFor={id}
            className="text-text-muted block text-xs font-semibold uppercase tracking-[0.08em]"
          >
            {label}
          </label>
        )}
        <textarea
          id={id}
          ref={ref}
          className={cn(
            'border-border-strong/70 bg-bg-canvas/85 text-text-primary shadow-inner-panel placeholder:text-text-dim focus:border-accent-secondary/55 focus:ring-accent-secondary/20 min-h-[80px] w-full resize-none rounded-xl border px-3 py-2.5 text-sm transition-colors duration-200 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60',
            error &&
              'border-state-error/50 text-state-error placeholder:text-state-error/70 focus:border-state-error/70 focus:ring-state-error/20',
            className
          )}
          {...props}
        />
        {error && <p className="text-state-error mt-1 text-xs">{error}</p>}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: { value: string; label: string }[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, options, id, ...props }, ref) => {
    return (
      <div className="space-y-1.5">
        {label && (
          <label
            htmlFor={id}
            className="text-text-muted block text-xs font-semibold uppercase tracking-[0.08em]"
          >
            {label}
          </label>
        )}
        <select
          id={id}
          ref={ref}
          className={cn(
            'border-border-strong/70 bg-bg-canvas/85 text-text-primary shadow-inner-panel focus:border-accent-secondary/55 focus:ring-accent-secondary/20 w-full appearance-none rounded-xl border bg-[url("data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2224%22%20height%3D%2224%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23a7b7cb%22%20stroke-width%3D%222%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E")] bg-[length:16px] bg-[right_8px_center] bg-no-repeat px-3 py-2.5 pr-9 text-sm transition-colors duration-200 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60',
            className
          )}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    );
  }
);

Select.displayName = 'Select';
