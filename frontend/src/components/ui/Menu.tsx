import { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface MenuProps {
  trigger: React.ReactNode;
  children: React.ReactNode;
  align?: 'left' | 'right';
  className?: string;
}

interface MenuItemProps {
  onClick: () => void;
  children: React.ReactNode;
  destructive?: boolean;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export function Menu({ trigger, children, align = 'right', className }: MenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    if (open) {
      document.addEventListener('keydown', handleEscape);
    }
    return () => document.removeEventListener('keydown', handleEscape);
  }, [open]);

  return (
    <div ref={menuRef} className={cn('relative inline-flex', className)}>
      <div onClick={() => setOpen(prev => !prev)}>{trigger}</div>
      {open && (
        <div
          className={cn(
            'absolute top-full mt-1 z-50 min-w-[180px] rounded-[var(--radius-xs)] bg-surface-container py-1 shadow-[var(--shadow-elevation-2)] animate-in fade-in zoom-in-95 duration-150',
            align === 'right' ? 'right-0' : 'left-0'
          )}
          role="menu"
        >
          <div onClick={() => setOpen(false)}>
            {children}
          </div>
        </div>
      )}
    </div>
  );
}

export function MenuItem({ onClick, children, destructive, icon, disabled, className }: MenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex items-center gap-3 w-full px-4 py-2.5 text-sm text-left transition-colors',
        destructive
          ? 'text-error hover:bg-error/8'
          : 'text-on-surface hover:bg-on-surface/8',
        disabled && 'opacity-38 pointer-events-none',
        className
      )}
    >
      {icon && <span className="[&_svg]:size-[18px] flex-shrink-0">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}
