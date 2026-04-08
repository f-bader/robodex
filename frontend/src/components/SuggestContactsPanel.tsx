import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { eventApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import Chip from '@/components/ui/Chip';
import { SparklesIcon, PlusIcon, PersonAddIcon } from '@/components/ui/icons';
import { showSnackbar } from '@/components/ui/Snackbar';
import type { SuggestedContact } from '@robodex/shared';

interface SuggestContactsPanelProps {
  eventId: string;
  linkedContactIds: number[];
  onLinkContact: (contactId: number, role: string) => void;
  onCreateAndLink: (name: string, role: string) => Promise<void>;
}

export default function SuggestContactsPanel({
  eventId,
  linkedContactIds,
  onLinkContact,
  onCreateAndLink,
}: SuggestContactsPanelProps) {
  const [suggestions, setSuggestions] = useState<SuggestedContact[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [hasGenerated, setHasGenerated] = useState(false);
  const [creating, setCreating] = useState<Set<string>>(new Set());

  const suggestMutation = useMutation({
    mutationFn: () => eventApi.suggestContacts(eventId),
    onSuccess: (data) => {
      setSuggestions(data.suggestions);
      setDismissed(new Set());
      setHasGenerated(true);
      if (data.suggestions.length === 0) {
        showSnackbar({ message: 'No contact suggestions found', type: 'default' });
      }
    },
    onError: (err: unknown) => {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      const serverMessage = axiosErr?.response?.data?.error;
      showSnackbar({ message: serverMessage || 'Failed to suggest contacts', type: 'error' });
    },
  });

  const handleLink = (suggestion: SuggestedContact) => {
    if (!suggestion.matched_contact_id) return;
    onLinkContact(suggestion.matched_contact_id, suggestion.role);
    setDismissed((prev) => new Set([...prev, suggestion.name]));
    showSnackbar({
      message: `Linked ${suggestion.matched_contact_name} as ${suggestion.role}`,
      type: 'success',
    });
  };

  const handleDismiss = (name: string) => {
    setDismissed((prev) => new Set([...prev, name]));
  };

  const handleCreateAndLink = async (suggestion: SuggestedContact) => {
    setCreating((prev) => new Set([...prev, suggestion.name]));
    try {
      await onCreateAndLink(suggestion.name, suggestion.role);
      setDismissed((prev) => new Set([...prev, suggestion.name]));
    } finally {
      setCreating((prev) => {
        const next = new Set(prev);
        next.delete(suggestion.name);
        return next;
      });
    }
  };

  // Filter out already-linked and dismissed suggestions
  const visibleSuggestions = suggestions.filter(
    (s) =>
      !dismissed.has(s.name) &&
      (!s.matched_contact_id || !linkedContactIds.includes(s.matched_contact_id))
  );

  return (
    <div className="mb-4">
      {!hasGenerated ? (
        <Button
          variant="tonal"
          size="sm"
          onClick={() => suggestMutation.mutate()}
          disabled={suggestMutation.isPending}
          className="mb-2"
        >
          <SparklesIcon size={16} />
          {suggestMutation.isPending ? 'Finding...' : 'Suggest speakers & organizers'}
        </Button>
      ) : visibleSuggestions.length > 0 ? (
        <div className="p-4 rounded-[var(--radius-md)] bg-primary/5 border border-primary/15 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-on-surface">
              <SparklesIcon size={16} className="text-primary" />
              AI Suggestions
            </div>
            <Button
              variant="text"
              size="sm"
              onClick={() => suggestMutation.mutate()}
              disabled={suggestMutation.isPending}
            >
              {suggestMutation.isPending ? 'Refreshing...' : 'Refresh'}
            </Button>
          </div>
          <div className="space-y-2">
            {visibleSuggestions.map((suggestion) => (
              <div
                key={suggestion.name}
                className="flex items-center gap-3 px-3 py-2 rounded-[var(--radius-sm)] bg-surface"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {suggestion.matched_contact_id ? (
                      <span className="text-sm font-medium text-on-surface truncate">
                        {suggestion.matched_contact_name}
                      </span>
                    ) : (
                      <span className="text-sm text-on-surface-variant truncate">
                        {suggestion.name}
                      </span>
                    )}
                    <Chip
                      label={suggestion.role}
                      variant="tonal"
                      size="sm"
                    />
                    {!suggestion.matched_contact_id && (
                      <span className="text-xs text-on-surface-variant/60 italic">
                        Not in contacts
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {suggestion.matched_contact_id ? (
                    <Button
                      variant="tonal"
                      size="sm"
                      onClick={() => handleLink(suggestion)}
                    >
                      <PlusIcon size={14} />
                      Add
                    </Button>
                  ) : (
                    <Button
                      variant="outlined"
                      size="sm"
                      onClick={() => handleCreateAndLink(suggestion)}
                      disabled={creating.has(suggestion.name)}
                    >
                      <PersonAddIcon size={14} />
                      {creating.has(suggestion.name) ? 'Creating...' : 'Create & Add'}
                    </Button>
                  )}
                  <button
                    onClick={() => handleDismiss(suggestion.name)}
                    className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-surface-container-high text-on-surface-variant/60 hover:text-on-surface-variant transition-colors cursor-pointer"
                    title="Dismiss"
                  >
                    &times;
                  </button>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-on-surface-variant/60 mt-1">
            AI suggestions may be inaccurate. Verify before linking.
          </p>
        </div>
      ) : hasGenerated ? (
        <div className="flex items-center gap-2">
          <Button
            variant="text"
            size="sm"
            onClick={() => suggestMutation.mutate()}
            disabled={suggestMutation.isPending}
          >
            <SparklesIcon size={16} />
            {suggestMutation.isPending ? 'Finding...' : 'Suggest more contacts'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
