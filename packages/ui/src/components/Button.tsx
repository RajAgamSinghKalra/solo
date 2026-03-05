import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../lib/utils';

const buttonVariants = cva(
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-secondary/50 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary:
          'border-accent-primary/60 from-accent-primary to-state-warning bg-gradient-to-r text-text-inverse shadow-glow-sm hover:brightness-105 hover:shadow-glow-md active:scale-[0.985]',
        secondary:
          'border-border-strong/70 bg-bg-elevated/85 text-text-primary hover:border-accent-secondary/35 hover:bg-bg-elevated',
        ghost:
          'border-transparent text-text-muted hover:border-border-subtle/60 hover:bg-bg-elevated/40 hover:text-text-primary',
        danger:
          'border-state-error/35 bg-state-error/15 text-state-error hover:border-state-error/55 hover:bg-state-error/22',
        glow: 'border-accent-secondary/35 bg-accent-secondary/12 text-accent-secondary shadow-glow-blue hover:border-accent-secondary/55 hover:shadow-glow-md',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-10 px-4 text-sm',
        lg: 'h-12 px-6 text-base',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  children: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, children, ...props }, ref) => {
    return (
      <button className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props}>
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
