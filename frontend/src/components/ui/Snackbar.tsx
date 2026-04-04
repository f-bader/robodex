import { useEffect, useState, useCallback } from 'react';
import { cn } from '@/lib/utils';

interface SnackbarMessage {
  id: string;
  message: string;
  type?: 'default' | 'success' | 'error';
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
}

let addSnackbarGlobal: ((msg: Omit<SnackbarMessage, 'id'>) => void) | null = null;

// eslint-disable-next-line react-refresh/only-export-components
export function showSnackbar(msg: Omit<SnackbarMessage, 'id'>) {
  if (addSnackbarGlobal) {
    addSnackbarGlobal(msg);
  }
}

export function SnackbarContainer() {
  const [messages, setMessages] = useState<SnackbarMessage[]>([]);

  const addMessage = useCallback((msg: Omit<SnackbarMessage, 'id'>) => {
    const id = Math.random().toString(36).slice(2);
    setMessages(prev => [...prev, { ...msg, id }]);
    const duration = msg.duration ?? 4000;
    setTimeout(() => {
      setMessages(prev => prev.filter(m => m.id !== id));
    }, duration);
  }, []);

  useEffect(() => {
    addSnackbarGlobal = addMessage;
    return () => { addSnackbarGlobal = null; };
  }, [addMessage]);

  const dismiss = (id: string) => {
    setMessages(prev => prev.filter(m => m.id !== id));
  };

  return (
    <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 items-center pointer-events-none w-full max-w-md px-4">
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={cn(
            'pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-[var(--radius-xs)] shadow-[var(--shadow-elevation-3)] min-w-[288px] max-w-full animate-in slide-in-from-bottom-4 fade-in duration-200',
            msg.type === 'error' ? 'bg-error-container text-on-error-container' : 'bg-inverse-surface text-inverse-on-surface'
          )}
        >
          <span className="text-sm flex-1">{msg.message}</span>
          {msg.action && (
            <button
              onClick={() => {
                msg.action!.onClick();
                dismiss(msg.id);
              }}
              className="text-sm font-medium text-inverse-primary hover:opacity-80 transition-opacity flex-shrink-0"
            >
              {msg.action.label}
            </button>
          )}
          <button
            onClick={() => dismiss(msg.id)}
            className="text-inverse-on-surface/60 hover:text-inverse-on-surface transition-colors flex-shrink-0"
            aria-label="Dismiss"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
