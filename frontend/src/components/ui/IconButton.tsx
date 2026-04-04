import { cn } from '@/lib/utils';

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'standard' | 'filled' | 'tonal' | 'outlined';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

export default function IconButton({
  variant = 'standard',
  size = 'md',
  className,
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center rounded-full transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-38 disabled:pointer-events-none select-none cursor-pointer',
        {
          'text-on-surface-variant hover:bg-on-surface/8 active:bg-on-surface/12': variant === 'standard',
          'bg-primary text-on-primary hover:bg-primary-dark shadow-[var(--shadow-elevation-1)]': variant === 'filled',
          'bg-surface-container-highest text-on-surface hover:bg-surface-container-highest/80': variant === 'tonal',
          'border border-outline text-on-surface-variant hover:bg-on-surface/8': variant === 'outlined',
        },
        {
          'w-8 h-8 [&_svg]:size-[18px]': size === 'sm',
          'w-10 h-10 [&_svg]:size-[20px]': size === 'md',
          'w-12 h-12 [&_svg]:size-[24px]': size === 'lg',
        },
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
