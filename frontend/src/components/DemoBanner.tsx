import { useEffect, useState } from 'react';
import apiClient from '@/lib/api-client';

/**
 * A subtle fixed banner displayed when the app is running in demo mode.
 * Fetches demo status from the /health endpoint on mount.
 */
export default function DemoBanner() {
  const [isDemoMode, setIsDemoMode] = useState(false);

  useEffect(() => {
    const checkDemoMode = async () => {
      try {
        const baseUrl = import.meta.env.VITE_API_URL || '/api';
        // Use the health endpoint (no auth required) to check demo status
        const healthUrl = baseUrl.replace(/\/api$/, '/health');
        const { data } = await apiClient.get(healthUrl);
        if (data?.demo_mode === true) {
          setIsDemoMode(true);
        }
      } catch {
        // Silently ignore -- not in demo mode or server unreachable
      }
    };
    checkDemoMode();
  }, []);

  if (!isDemoMode) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 lg:bottom-auto lg:top-1 lg:left-auto lg:right-4 lg:translate-x-0">
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-tertiary-container text-on-tertiary-container text-xs font-medium shadow-[var(--shadow-elevation-1)] select-none">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2L2 7l10 5 10-5-10-5z" />
          <path d="M2 17l10 5 10-5" />
          <path d="M2 12l10 5 10-5" />
        </svg>
        <span>Demo Mode -- AI responses are simulated</span>
      </div>
    </div>
  );
}
