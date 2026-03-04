import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-purple/50 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        primary:
          'bg-gradient-to-r from-neon-purple to-neon-blue text-white shadow-glow-sm hover:shadow-glow-md active:scale-[0.98]',
        secondary:
          'bg-solo-surface-light text-white border border-solo-border hover:border-neon-purple/40 hover:bg-solo-surface-light/80',
        ghost: 'text-gray-400 hover:text-white hover:bg-white/5',
        danger:
          'bg-neon-red/10 text-neon-red border border-neon-red/20 hover:bg-neon-red/20 hover:border-neon-red/40',
        glow: 'bg-solo-surface text-neon-blue border border-neon-blue/30 shadow-glow-blue hover:shadow-glow-md hover:border-neon-blue/50',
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
