import { cn } from '@/lib/utils';

interface BadgeProps {
  count: number;
  max?: number;
  variant?: 'default' | 'error';
  className?: string;
}

export default function Badge({ count, max = 99, variant = 'default', className }: BadgeProps) {
  if (count <= 0) return null;

  const display = count > max ? `${max}+` : count.toString();

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-xs font-medium',
        {
          'bg-primary text-on-primary': variant === 'default',
          'bg-error text-error-foreground': variant === 'error',
        },
        className
      )}
    >
      {display}
    </span>
  );
}
