import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { eventApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import TextField from '@/components/ui/TextField';
import { Dialog, DialogTitle, DialogContent, DialogActions } from '@/components/ui/Dialog';
import { showSnackbar } from '@/components/ui/Snackbar';
import { SparklesIcon, CloseIcon } from '@/components/ui/icons';
import type { EnrichedEventResult, CreateEventRequest } from '@robodex/shared';

interface BulkEventDialogProps {
  open: boolean;
  onClose: () => void;
}

export default function BulkEventDialog({ open, onClose }: BulkEventDialogProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Step 1: Input event names
  const [inputText, setInputText] = useState('');
  // Step 2: Review enriched results
  const [enrichedEvents, setEnrichedEvents] = useState<EnrichedEventResult[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [step, setStep] = useState<'input' | 'review'>('input');

  const enrichMutation = useMutation({
    mutationFn: (names: string[]) =>
      eventApi.enrich({ events: names.map((name) => ({ name })) }),
    onSuccess: (data) => {
      setEnrichedEvents(data.events);
      setSelectedIndices(new Set(data.events.map((_, i) => i)));
      setStep('review');
    },
    onError: (err: unknown) => {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      const serverMessage = axiosErr?.response?.data?.error;
      showSnackbar({ message: serverMessage || 'Failed to enrich events', type: 'error' });
    },
  });

  const bulkCreateMutation = useMutation({
    mutationFn: (events: CreateEventRequest[]) =>
      eventApi.bulkCreate({ events }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      const count = data.events.length;
      showSnackbar({ message: `${count} event${count !== 1 ? 's' : ''} created`, type: 'success' });
      handleClose();
      // Navigate to events list to see the new events
      navigate('/events');
    },
    onError: () => {
      showSnackbar({ message: 'Failed to create events', type: 'error' });
    },
  });

  const handleClose = () => {
    setInputText('');
    setEnrichedEvents([]);
    setSelectedIndices(new Set());
    setStep('input');
    onClose();
  };

  const handleEnrich = () => {
    const names = inputText
      .split(/[,\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (names.length === 0) {
      showSnackbar({ message: 'Enter at least one event name', type: 'error' });
      return;
    }

    if (names.length > 20) {
      showSnackbar({ message: 'Maximum 20 events at a time', type: 'error' });
      return;
    }

    enrichMutation.mutate(names);
  };

  const handleToggleSelect = (index: number) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const handleFieldChange = (index: number, field: keyof EnrichedEventResult, value: string) => {
    setEnrichedEvents((prev) =>
      prev.map((ev, i) =>
        i === index ? { ...ev, [field]: value || undefined } : ev
      )
    );
  };

  const handleRemoveEvent = (index: number) => {
    setEnrichedEvents((prev) => prev.filter((_, i) => i !== index));
    setSelectedIndices((prev) => {
      const next = new Set<number>();
      for (const idx of prev) {
        if (idx < index) next.add(idx);
        else if (idx > index) next.add(idx - 1);
        // Skip the removed index
      }
      return next;
    });
  };

  const handleCreate = () => {
    const events: CreateEventRequest[] = enrichedEvents
      .filter((_, i) => selectedIndices.has(i))
      .map((ev) => ({
        name: ev.name,
        event_date: ev.event_date || undefined,
        end_date: ev.end_date || undefined,
        description: ev.description || undefined,
        location: ev.location || undefined,
        city: ev.city || undefined,
        country: ev.country || undefined,
      }));

    if (events.length === 0) {
      showSnackbar({ message: 'Select at least one event to create', type: 'error' });
      return;
    }

    bulkCreateMutation.mutate(events);
  };

  const selectedCount = enrichedEvents.filter((_, i) => selectedIndices.has(i)).length;

  return (
    <Dialog open={open} onClose={handleClose} className="max-w-2xl">
      <DialogTitle>
        {step === 'input' ? 'Add Multiple Events with AI' : 'Review Events'}
      </DialogTitle>

      <DialogContent className="space-y-4">
        {step === 'input' ? (
          <>
            <p className="text-sm text-on-surface-variant">
              Enter event names separated by commas or new lines. AI will fill in dates, locations, and descriptions.
            </p>
            <TextField
              label="Event Names"
              multiline
              value={inputText}
              onChange={(e) => setInputText((e.target as HTMLTextAreaElement).value)}
              placeholder={"KubeCon EU 2026\nAWS re:Invent 2026\nGopherCon 2026"}
              className="min-h-[120px]"
            />
          </>
        ) : (
          <>
            <p className="text-sm text-on-surface-variant">
              Review and edit the AI-enriched details. Uncheck events you don't want to create.
            </p>
            <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-1">
              {enrichedEvents.map((ev, index) => (
                <div
                  key={index}
                  className={`p-4 rounded-[var(--radius-md)] border transition-colors ${
                    selectedIndices.has(index)
                      ? 'border-primary/30 bg-primary/5'
                      : 'border-outline/20 bg-surface-container/30 opacity-60'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selectedIndices.has(index)}
                      onChange={() => handleToggleSelect(index)}
                      className="mt-1 w-4 h-4 accent-[var(--color-primary)] cursor-pointer"
                    />
                    <div className="flex-1 space-y-3 min-w-0">
                      <input
                        value={ev.name}
                        onChange={(e) => handleFieldChange(index, 'name', e.target.value)}
                        className="w-full text-sm font-medium text-on-surface bg-transparent border-b border-outline/30 focus:border-primary focus:outline-none pb-1"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-xs text-on-surface-variant">Start Date</label>
                          <input
                            type="date"
                            value={ev.event_date || ''}
                            onChange={(e) => handleFieldChange(index, 'event_date', e.target.value)}
                            className="w-full h-8 px-2 rounded-[var(--radius-xs)] border border-outline/30 text-xs bg-surface text-on-surface focus:outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-on-surface-variant">End Date</label>
                          <input
                            type="date"
                            value={ev.end_date || ''}
                            onChange={(e) => handleFieldChange(index, 'end_date', e.target.value)}
                            className="w-full h-8 px-2 rounded-[var(--radius-xs)] border border-outline/30 text-xs bg-surface text-on-surface focus:outline-none focus:border-primary"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-xs text-on-surface-variant">Location</label>
                          <input
                            value={ev.location || ''}
                            onChange={(e) => handleFieldChange(index, 'location', e.target.value)}
                            className="w-full h-8 px-2 rounded-[var(--radius-xs)] border border-outline/30 text-xs bg-surface text-on-surface focus:outline-none focus:border-primary"
                            placeholder="Venue"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-on-surface-variant">City</label>
                          <input
                            value={ev.city || ''}
                            onChange={(e) => handleFieldChange(index, 'city', e.target.value)}
                            className="w-full h-8 px-2 rounded-[var(--radius-xs)] border border-outline/30 text-xs bg-surface text-on-surface focus:outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-on-surface-variant">Country</label>
                          <input
                            value={ev.country || ''}
                            onChange={(e) => handleFieldChange(index, 'country', e.target.value)}
                            className="w-full h-8 px-2 rounded-[var(--radius-xs)] border border-outline/30 text-xs bg-surface text-on-surface focus:outline-none focus:border-primary"
                          />
                        </div>
                      </div>
                      {ev.description && (
                        <div>
                          <label className="text-xs text-on-surface-variant">Description</label>
                          <textarea
                            value={ev.description || ''}
                            onChange={(e) => handleFieldChange(index, 'description', e.target.value)}
                            rows={2}
                            className="w-full px-2 py-1 rounded-[var(--radius-xs)] border border-outline/30 text-xs bg-surface text-on-surface focus:outline-none focus:border-primary resize-none"
                          />
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => handleRemoveEvent(index)}
                      className="flex items-center justify-center w-7 h-7 rounded-full hover:bg-error/8 text-on-surface-variant/60 hover:text-error transition-colors cursor-pointer flex-shrink-0"
                      title="Remove"
                    >
                      <CloseIcon size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </DialogContent>

      <DialogActions>
        <Button variant="text" onClick={handleClose}>
          Cancel
        </Button>
        {step === 'input' ? (
          <Button
            variant="filled"
            onClick={handleEnrich}
            disabled={enrichMutation.isPending || !inputText.trim()}
          >
            <SparklesIcon size={16} />
            {enrichMutation.isPending ? 'Enriching...' : 'Enrich with AI'}
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="text" onClick={() => setStep('input')}>
              Back
            </Button>
            <Button
              variant="filled"
              onClick={handleCreate}
              disabled={bulkCreateMutation.isPending || selectedCount === 0}
            >
              {bulkCreateMutation.isPending
                ? 'Creating...'
                : `Create ${selectedCount} Event${selectedCount !== 1 ? 's' : ''}`}
            </Button>
          </div>
        )}
      </DialogActions>
    </Dialog>
  );
}
