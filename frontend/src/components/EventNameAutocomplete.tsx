import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { eventApi } from '@/lib/api';
import TextField from '@/components/ui/TextField';
import { showSnackbar } from '@/components/ui/Snackbar';
import type { WhereMyMvpsConference } from '@robodex/shared';

interface EventNameAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelect: (conference: WhereMyMvpsConference) => void;
  onTokenError: (message?: string) => void;
}

function isTokenError(code?: string): boolean {
  return code === 'WHEREMYMVPS_TOKEN_REQUIRED' || code === 'WHEREMYMVPS_TOKEN_INVALID';
}

export default function EventNameAutocomplete({
  value,
  onChange,
  onSelect,
  onTokenError,
}: EventNameAutocompleteProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const query = value.trim();

  const { data: conferences, isLoading, error } = useQuery({
    queryKey: ['wheremymvps-search', query],
    queryFn: () => eventApi.searchWhereMyMvps(query),
    enabled: showSuggestions && query.length >= 3,
    staleTime: 30_000,
  });

  const axiosError = error as { response?: { data?: { code?: string; error?: string } } } | null;
  const errorCode = axiosError?.response?.data?.code;
  const errorMessage = axiosError?.response?.data?.error;
  const hasBlockingError = isTokenError(errorCode)
    || errorCode === 'WHEREMYMVPS_DEMO_TOKEN_INVALID'
    || errorCode === 'WHEREMYMVPS_DEMO_TOKEN_MISSING';

  useEffect(() => {
    if (isTokenError(errorCode)) {
      onTokenError(errorMessage);
      return;
    }

    if (errorCode === 'WHEREMYMVPS_DEMO_TOKEN_INVALID' || errorCode === 'WHEREMYMVPS_DEMO_TOKEN_MISSING') {
      showSnackbar({
        message: errorMessage || 'WhereMyMVPs is unavailable in this demo.',
        type: 'error',
      });
    }
  }, [errorCode, errorMessage, onTokenError]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (conference: WhereMyMvpsConference) => {
    onSelect(conference);
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} className="relative">
      <TextField
        ref={inputRef}
        label="Event Name"
        value={value}
        onChange={(e) => {
          onChange((e.target as HTMLInputElement).value);
          setShowSuggestions(true);
        }}
        onFocus={() => setShowSuggestions(true)}
        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
        required
        placeholder="e.g., Black Ice Summit 2026"
        helperText={query.length > 0 && query.length < 3 ? 'Type at least 3 characters to search WhereMyMVPs.' : undefined}
      />

      {showSuggestions && query.length >= 3 && !hasBlockingError && (
        <div className="absolute z-20 w-full mt-1 bg-surface-container rounded-[var(--radius-sm)] shadow-[var(--shadow-elevation-2)] border border-outline-variant/50 max-h-72 overflow-y-auto">
          {isLoading && (
            <div className="px-4 py-3 text-sm text-on-surface-variant">Searching conferences...</div>
          )}

          {!isLoading && conferences && conferences.length > 0 && (
            <ul className="py-1">
              {conferences.map((conference) => (
                <li key={conference.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(conference);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-on-surface/8 focus:bg-on-surface/8 focus:outline-none transition-colors cursor-pointer"
                  >
                    <div className="text-sm font-medium text-on-surface">{conference.name}</div>
                    <div className="text-xs text-on-surface-variant mt-0.5">
                      {[conference.location, conference.country, conference.startDate].filter(Boolean).join(' • ')}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!isLoading && conferences && conferences.length === 0 && (
            <div className="px-4 py-3 text-sm text-on-surface-variant">No matching conferences found</div>
          )}
        </div>
      )}
    </div>
  );
}
