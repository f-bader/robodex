import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { eventApi } from '@/lib/api';
import { Dialog, DialogActions, DialogContent, DialogTitle } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/button';
import { showSnackbar } from '@/components/ui/Snackbar';
import type { ImportWhereMyMvpsResponse } from '@robodex/shared';

interface ImportConferencesDialogProps {
  open: boolean;
  onClose: () => void;
  onTokenError: (message: string, readOnly?: boolean) => void;
  onImported: (result: ImportWhereMyMvpsResponse) => void;
}

function isTokenError(code?: string): boolean {
  return code === 'WHEREMYMVPS_TOKEN_REQUIRED'
    || code === 'WHEREMYMVPS_TOKEN_INVALID'
    || code === 'WHEREMYMVPS_DEMO_TOKEN_INVALID'
    || code === 'WHEREMYMVPS_DEMO_TOKEN_MISSING';
}

function isReadOnlyTokenError(code?: string): boolean {
  return code === 'WHEREMYMVPS_DEMO_TOKEN_INVALID' || code === 'WHEREMYMVPS_DEMO_TOKEN_MISSING';
}

function formatDate(startDate?: string, endDate?: string): string {
  if (!startDate) return 'No date';

  const opts: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  };
  const start = new Date(startDate).toLocaleDateString('en-US', opts);
  if (!endDate || endDate === startDate) return start;
  const end = new Date(endDate).toLocaleDateString('en-US', opts);
  return `${start} - ${end}`;
}

export default function ImportConferencesDialog({
  open,
  onClose,
  onTokenError,
  onImported,
}: ImportConferencesDialogProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string> | null>(null);

  const previewQuery = useQuery({
    queryKey: ['wheremymvps-import-preview'],
    queryFn: () => eventApi.previewWhereMyMvpsImport(),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;

    const axiosError = previewQuery.error as { response?: { data?: { code?: string; error?: string } } } | null;
    const code = axiosError?.response?.data?.code;
    if (isTokenError(code)) {
      onClose();
      onTokenError(
        axiosError?.response?.data?.error || 'WhereMyMVPs token is required.',
        isReadOnlyTokenError(code),
      );
    }
  }, [open, onClose, onTokenError, previewQuery.error]);

  const importMutation = useMutation({
    mutationFn: (conferenceIds: string[]) => eventApi.importWhereMyMvps({ conferenceIds }),
    onSuccess: (result) => {
      onImported(result);
      onClose();
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { code?: string; error?: string } } };
      const code = axiosError?.response?.data?.code;
      const message = axiosError?.response?.data?.error || 'Could not import conferences.';

      if (isTokenError(code)) {
        onClose();
        onTokenError(message, isReadOnlyTokenError(code));
        return;
      }

      showSnackbar({ message, type: 'error' });
    },
  });

  const importable = useMemo(() => previewQuery.data?.importable || [], [previewQuery.data]);
  const currentSelectedIds = useMemo(() => {
    if (selectedIds === null) {
      return new Set(importable.map((conference) => conference.id));
    }

    const importableIds = new Set(importable.map((conference) => conference.id));
    return new Set(Array.from(selectedIds).filter((conferenceId) => importableIds.has(conferenceId)));
  }, [importable, selectedIds]);
  const selectedCount = currentSelectedIds.size;
  const allSelected = importable.length > 0 && selectedCount === importable.length;
  const description = useMemo(() => {
    if (!previewQuery.data) return '';
    return `${previewQuery.data.importable.length} conference${previewQuery.data.importable.length !== 1 ? 's' : ''} ready to import, ${previewQuery.data.skipped} skipped as duplicates.`;
  }, [previewQuery.data]);

  const toggleConference = (conferenceId: string) => {
    setSelectedIds((prev) => {
      const next = prev === null
        ? new Set(importable.map((conference) => conference.id))
        : new Set(prev);
      if (next.has(conferenceId)) {
        next.delete(conferenceId);
      } else {
        next.add(conferenceId);
      }
      return next;
    });
  };

  const handleImport = () => {
    if (currentSelectedIds.size === 0) {
      showSnackbar({ message: 'Select at least one conference to import.', type: 'error' });
      return;
    }

    importMutation.mutate(Array.from(currentSelectedIds));
  };

  return (
    <Dialog open={open} onClose={importMutation.isPending ? () => undefined : onClose} className="max-w-3xl">
      <DialogTitle className="flex items-center justify-between gap-3">
        <span>Import Conferences</span>
        {!previewQuery.isLoading && importable.length > 0 && (
          <span className="inline-flex items-center rounded-full bg-secondary-container px-3 py-1 text-xs font-medium text-on-secondary-container">
            {selectedCount} of {importable.length} selected
          </span>
        )}
      </DialogTitle>
      <DialogContent className="space-y-4">
        {previewQuery.isLoading && (
          <div className="flex items-center justify-center py-10">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        )}

        {!previewQuery.isLoading && previewQuery.data && (
          <>
            <p className="text-sm text-on-surface-variant">{description}</p>
            <p className="text-xs text-on-surface-variant">
              Import powered by{' '}
              <a
                href="https://wheremymvps.at"
                target="_blank"
                rel="noreferrer"
                className="text-primary hover:underline"
              >
                wheremymvps.at
              </a>{' '}
              with big thanks to Graham Gold.
            </p>

            {importable.length > 0 ? (
              <>
                <div className="flex items-center justify-end gap-2 rounded-[var(--radius-md)] bg-surface-container px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="text"
                      size="sm"
                      onClick={() => setSelectedIds(null)}
                      disabled={allSelected}
                    >
                      Select all
                    </Button>
                    <Button
                      variant="text"
                      size="sm"
                      onClick={() => setSelectedIds(new Set())}
                      disabled={selectedCount === 0}
                    >
                      Deselect all
                    </Button>
                  </div>
                </div>

                <div className="max-h-[55vh] overflow-y-auto pr-1 space-y-3">
                  {importable.map((conference) => {
                    const location = [conference.location, conference.country].filter(Boolean).join(', ');
                    return (
                        <label
                          key={conference.id}
                          className={`flex items-start gap-3 p-4 rounded-[var(--radius-md)] border cursor-pointer transition-colors ${
                          currentSelectedIds.has(conference.id)
                            ? 'border-primary/30 bg-primary/5'
                            : 'border-outline/20 bg-surface-container/30'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={currentSelectedIds.has(conference.id)}
                          onChange={() => toggleConference(conference.id)}
                          className="mt-1 w-4 h-4 accent-[var(--color-primary)] cursor-pointer"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <div className="text-sm font-medium text-on-surface">{conference.name}</div>
                              <div className="text-xs text-on-surface-variant mt-1">
                                {formatDate(conference.startDate, conference.endDate)}
                                {location ? ` • ${location}` : ''}
                              </div>
                            </div>
                          </div>
                          {conference.description && (
                            <p className="text-xs text-on-surface-variant mt-2 line-clamp-3">
                              {conference.description}
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="rounded-[var(--radius-md)] bg-surface-container px-4 py-6 text-sm text-on-surface-variant">
                No new conferences are available to import.
              </div>
            )}
          </>
        )}

        {!previewQuery.isLoading && previewQuery.error && !isTokenError((previewQuery.error as { response?: { data?: { code?: string } } }).response?.data?.code) && (
          <div className="rounded-[var(--radius-md)] bg-error/8 text-error px-4 py-3 text-sm">
            {(previewQuery.error as { response?: { data?: { error?: string } } }).response?.data?.error || 'Could not load conferences to import.'}
          </div>
        )}
      </DialogContent>
      <DialogActions>
        {previewQuery.error && !previewQuery.isLoading && (
          <Button variant="text" onClick={() => previewQuery.refetch()} disabled={previewQuery.isFetching || importMutation.isPending}>
            Retry
          </Button>
        )}
        <Button variant="text" onClick={onClose} disabled={importMutation.isPending}>
          Cancel
        </Button>
        <Button
          variant="filled"
          onClick={handleImport}
          disabled={importMutation.isPending || previewQuery.isLoading || importable.length === 0}
        >
          {importMutation.isPending ? 'Importing...' : selectedCount === importable.length ? 'Import All' : `Import Selected (${selectedCount})`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
