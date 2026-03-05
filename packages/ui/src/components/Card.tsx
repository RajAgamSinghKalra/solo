import React from 'react';
import { cn } from '../lib/utils';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  glow?: boolean;
  neon?: boolean;
  children: React.ReactNode;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, glow, neon, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'widget-shell text-text-primary rounded-2xl p-4 backdrop-blur-xl transition-all duration-300',
          'hover:border-border-strong/80 hover:-translate-y-0.5',
          glow && 'shadow-glow-sm hover:shadow-glow-md',
          neon && 'border-accent-secondary/50 shadow-glow-blue',
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  children,
  ...props
}) => (
  <div
    className={cn(
      'border-border-subtle/60 flex items-center justify-between border-b pb-3',
      className
    )}
    {...props}
  >
    {children}
  </div>
);

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  className,
  children,
  ...props
}) => (
  <h3
    className={cn(
      'font-display text-text-primary text-lg font-semibold uppercase tracking-[0.08em]',
      className
    )}
    {...props}
  >
    {children}
  </h3>
);

export const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  children,
  ...props
}) => (
  <div className={cn('pt-3', className)} {...props}>
    {children}
  </div>
);
