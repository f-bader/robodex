import { useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}

interface DialogTitleProps {
  children: React.ReactNode;
  className?: string;
}

interface DialogContentProps {
  children: React.ReactNode;
  className?: string;
}

interface DialogActionsProps {
  children: React.ReactNode;
  className?: string;
}

export function Dialog({ open, onClose, children, className }: DialogProps) {
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
  }, [onClose]);

  useEffect(() => {
    if (open) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [open, handleKeyDown]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Scrim */}
      <div
        className="absolute inset-0 bg-on-surface/32 animate-in fade-in duration-200"
        onClick={onClose}
      />
      {/* Dialog */}
      <div
        className={cn(
          'relative bg-surface-container-high rounded-[var(--radius-xl)] shadow-[var(--shadow-elevation-3)] w-full max-w-lg max-h-[calc(100vh-32px)] overflow-y-auto',
          'animate-in zoom-in-95 fade-in duration-200',
          className
        )}
        role="dialog"
        aria-modal="true"
      >
        {children}
      </div>
    </div>
  );
}

export function DialogTitle({ children, className }: DialogTitleProps) {
  return (
    <h2 className={cn('text-xl font-medium text-on-surface px-6 pt-6 pb-2', className)}>
      {children}
    </h2>
  );
}

export function DialogContent({ children, className }: DialogContentProps) {
  return (
    <div className={cn('px-6 py-2 text-sm text-on-surface-variant', className)}>
      {children}
    </div>
  );
}

export function DialogActions({ children, className }: DialogActionsProps) {
  return (
    <div className={cn('flex items-center justify-end gap-2 px-6 py-4', className)}>
      {children}
    </div>
  );
}
