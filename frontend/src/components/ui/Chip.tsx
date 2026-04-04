import { cn } from '@/lib/utils';

interface ChipProps {
  label: string;
  variant?: 'filled' | 'outlined' | 'tonal';
  size?: 'sm' | 'md';
  selected?: boolean;
  onRemove?: () => void;
  onClick?: () => void;
  icon?: React.ReactNode;
  className?: string;
}

export default function Chip({
  label,
  variant = 'tonal',
  size = 'md',
  selected = false,
  onRemove,
  onClick,
  icon,
  className,
}: ChipProps) {
  const isClickable = !!onClick;
  const Component = isClickable ? 'button' : 'span';

  return (
    <Component
      type={isClickable ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 font-medium transition-all duration-150 select-none',
        {
          'h-8 px-4 text-sm rounded-[var(--radius-sm)]': size === 'md',
          'h-6 px-3 text-xs rounded-[var(--radius-xs)]': size === 'sm',
        },
        {
          'bg-secondary-container text-on-secondary-container': variant === 'tonal' && !selected,
          'bg-primary text-on-primary': (variant === 'tonal' && selected) || (variant === 'filled' && !selected),
          'border border-outline text-on-surface': variant === 'outlined' && !selected,
          'border border-primary bg-primary text-on-primary': variant === 'outlined' && selected,
          'bg-primary/90 text-on-primary': variant === 'filled' && selected,
        },
        isClickable && 'cursor-pointer hover:shadow-[var(--shadow-elevation-1)]',
        className
      )}
    >
      {icon && <span className="flex-shrink-0">{icon}</span>}
      <span className="truncate">{label}</span>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="flex-shrink-0 ml-0.5 rounded-full hover:bg-on-surface/12 p-0.5 transition-colors"
          aria-label={`Remove ${label}`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      )}
    </Component>
  );
}
