import { cn } from '@/lib/utils';

interface FABProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'tertiary' | 'surface';
  size?: 'default' | 'small' | 'large';
  icon: React.ReactNode;
  label?: string;
}

export default function FAB({
  variant = 'primary',
  size = 'default',
  icon,
  label,
  className,
  ...props
}: FABProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary select-none cursor-pointer',
        {
          'bg-primary-container text-on-primary-container': variant === 'primary',
          'bg-secondary-container text-on-secondary-container': variant === 'secondary',
          'bg-tertiary-container text-on-primary-container': variant === 'tertiary',
          'bg-surface-container-high text-primary': variant === 'surface',
        },
        {
          'h-14 min-w-14 rounded-[var(--radius-lg)] shadow-[var(--shadow-elevation-3)] hover:shadow-[var(--shadow-elevation-4)] [&_svg]:size-6': size === 'default',
          'h-10 min-w-10 rounded-[var(--radius-md)] shadow-[var(--shadow-elevation-2)] hover:shadow-[var(--shadow-elevation-3)] [&_svg]:size-5': size === 'small',
          'h-24 min-w-24 rounded-[var(--radius-xl)] shadow-[var(--shadow-elevation-3)] hover:shadow-[var(--shadow-elevation-4)] [&_svg]:size-9': size === 'large',
        },
        label ? 'px-4' : '',
        className
      )}
      {...props}
    >
      {icon}
      {label && <span className="font-medium text-sm pr-1">{label}</span>}
    </button>
  );
}
