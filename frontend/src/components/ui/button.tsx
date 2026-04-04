import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'filled' | 'outlined' | 'text' | 'tonal' | 'elevated' | 'destructive';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'filled', size = 'default', ...props }, ref) => {
    return (
      <button
        className={cn(
          "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-38 [&_svg]:pointer-events-none [&_svg]:size-[18px] [&_svg]:shrink-0 select-none cursor-pointer",
          {
            'bg-primary text-on-primary rounded-full shadow-[var(--shadow-elevation-1)] hover:shadow-[var(--shadow-elevation-2)] hover:bg-primary-dark active:shadow-[var(--shadow-elevation-1)]': variant === 'filled',
            'border border-outline text-primary rounded-full hover:bg-primary/8 active:bg-primary/12': variant === 'outlined',
            'text-primary rounded-full hover:bg-primary/8 active:bg-primary/12': variant === 'text',
            'bg-secondary-container text-on-secondary-container rounded-full shadow-none hover:shadow-[var(--shadow-elevation-1)] hover:bg-secondary-container/90': variant === 'tonal',
            'bg-surface-container-low text-primary rounded-full shadow-[var(--shadow-elevation-1)] hover:shadow-[var(--shadow-elevation-2)]': variant === 'elevated',
            'bg-error text-error-foreground rounded-full shadow-[var(--shadow-elevation-1)] hover:shadow-[var(--shadow-elevation-2)] hover:bg-error/90': variant === 'destructive',
          },
          {
            'h-10 px-6 text-sm': size === 'default',
            'h-8 px-4 text-xs': size === 'sm',
            'h-12 px-8 text-base': size === 'lg',
            'h-10 w-10 rounded-full p-0': size === 'icon',
          },
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button };
