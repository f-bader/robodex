import { useState, useRef, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { eventApi, settingsApi } from '@/lib/api';
import Layout from '@/components/Layout';
import AppBar from '@/components/AppBar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import FAB from '@/components/ui/FAB';
import EmptyState from '@/components/ui/EmptyState';
import Chip from '@/components/ui/Chip';
import BulkEventDialog from '@/components/BulkEventDialog';
import ImportConferencesDialog from '@/components/ImportConferencesDialog';
import WhereMyMvpsTokenDialog from '@/components/WhereMyMvpsTokenDialog';
import { showSnackbar } from '@/components/ui/Snackbar';
import { EventIcon, PlusIcon, MapPinIcon, PeopleIcon, GridIcon, ListIcon, SparklesIcon } from '@/components/ui/icons';

export default function EventsPage() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [fabMenuOpen, setFabMenuOpen] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [tokenDialogOpen, setTokenDialogOpen] = useState(false);
  const [tokenDialogMessage, setTokenDialogMessage] = useState('');
  const [tokenDialogReadOnly, setTokenDialogReadOnly] = useState(false);
  const fabMenuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const { data: events, isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: () => eventApi.getAll(),
  });

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get(),
  });

  const hasLlm = !!settings?.llm_provider;

  const handleImportSuccess = (data: Awaited<ReturnType<typeof eventApi.importWhereMyMvps>>) => {
    queryClient.invalidateQueries({ queryKey: ['events'] });
    showSnackbar({
      message: `Imported ${data.imported} conference${data.imported !== 1 ? 's' : ''}${data.skipped > 0 ? `, skipped ${data.skipped}` : ''}`,
      type: 'success',
    });
  };

  const handleTokenError = (message: string, readOnly: boolean = false) => {
    setTokenDialogMessage(message);
    setTokenDialogReadOnly(readOnly);
    setTokenDialogOpen(true);
  };

  // Close FAB menu on outside click
  useEffect(() => {
    if (!fabMenuOpen) return;
    const handler = (e: MouseEvent) => {
      if (fabMenuRef.current && !fabMenuRef.current.contains(e.target as Node)) {
        setFabMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [fabMenuOpen]);

  const filteredEvents = events?.filter((event) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      event.name.toLowerCase().includes(query) ||
      (event.location?.toLowerCase().includes(query) ?? false) ||
      (event.city?.toLowerCase().includes(query) ?? false) ||
      (event.country?.toLowerCase().includes(query) ?? false)
    );
  });

  const formatDate = (startDate?: string, endDate?: string) => {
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
  };

  const getLocationLine = (event: { location?: string; city?: string; country?: string }) => {
    const parts = [event.location, event.city, event.country].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : null;
  };

  return (
    <Layout>
      <AppBar
        title="Events"
        showSearch
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        actions={
          <div className="hidden sm:flex items-center gap-2">
            <Button
              variant="tonal"
              size="sm"
              onClick={() => setImportDialogOpen(true)}
            >
              Import Conferences
            </Button>
            <button
              onClick={() => setViewMode('grid')}
              className={`flex items-center justify-center w-10 h-10 rounded-full transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'text-on-surface-variant hover:bg-on-surface/8'
              }`}
              title="Grid view"
            >
              <GridIcon size={20} />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`flex items-center justify-center w-10 h-10 rounded-full transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'text-on-surface-variant hover:bg-on-surface/8'
              }`}
              title="List view"
            >
              <ListIcon size={20} />
            </button>
          </div>
        }
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Loading */}
        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        )}

        {/* Empty State */}
        {!isLoading && (!filteredEvents || filteredEvents.length === 0) && (
          <EmptyState
            icon={<EventIcon />}
            title={searchQuery ? 'No events found' : 'No events yet'}
            description={
              searchQuery
                ? 'Try adjusting your search query'
                : 'Events help you track where you met your contacts'
            }
            action={
              !searchQuery ? (
                <Chip
                  label="Add your first event"
                  variant="tonal"
                  icon={<PlusIcon size={16} />}
                  onClick={() => navigate('/events/new')}
                />
              ) : undefined
            }
          />
        )}

        {/* Grid View */}
        {!isLoading && filteredEvents && filteredEvents.length > 0 && viewMode === 'grid' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredEvents.map((event) => {
              const location = getLocationLine(event);
              const contactCount = event.contacts?.length ?? 0;
              return (
                <Card
                  key={event.id}
                  variant="filled"
                  className="cursor-pointer hover:shadow-[var(--shadow-elevation-2)] transition-shadow group"
                  onClick={() => navigate(`/events/${event.id}`)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-[var(--radius-md)] bg-tertiary-container text-on-tertiary-container flex items-center justify-center flex-shrink-0">
                        <EventIcon size={20} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-medium text-on-surface truncate group-hover:text-primary transition-colors">
                          {event.name}
                        </h3>
                        <p className="text-sm text-on-surface-variant mt-0.5">
                          {formatDate(event.event_date, event.end_date)}
                        </p>
                      </div>
                    </div>
                    {location && (
                      <div className="flex items-center gap-1.5 mt-3 text-xs text-on-surface-variant">
                        <MapPinIcon size={14} />
                        <span className="truncate">{location}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 mt-2 text-xs text-on-surface-variant">
                      <PeopleIcon size={14} />
                      <span>
                        {contactCount > 0
                          ? `${contactCount} contact${contactCount !== 1 ? 's' : ''}`
                          : 'No contacts'}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* List View */}
        {!isLoading && filteredEvents && filteredEvents.length > 0 && viewMode === 'list' && (
          <Card variant="filled" className="overflow-hidden">
            <div className="divide-y divide-outline-variant/50">
              {filteredEvents.map((event) => {
                const location = getLocationLine(event);
                const contactCount = event.contacts?.length ?? 0;
                return (
                  <button
                    key={event.id}
                    onClick={() => navigate(`/events/${event.id}`)}
                    className="w-full flex items-center gap-4 px-4 py-3 hover:bg-on-surface/4 transition-colors text-left cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-[var(--radius-md)] bg-tertiary-container text-on-tertiary-container flex items-center justify-center flex-shrink-0">
                      <EventIcon size={20} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3">
                        <h3 className="font-medium text-on-surface truncate">{event.name}</h3>
                        <span className="text-sm text-on-surface-variant flex-shrink-0">
                          {formatDate(event.event_date, event.end_date)}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 mt-0.5 text-sm text-on-surface-variant">
                        {location && (
                          <span className="flex items-center gap-1 truncate">
                            <MapPinIcon size={14} />
                            {location}
                          </span>
                        )}
                        <span className="flex items-center gap-1 flex-shrink-0">
                          <PeopleIcon size={14} />
                          {contactCount > 0
                            ? `${contactCount} contact${contactCount !== 1 ? 's' : ''}`
                            : 'No contacts'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        )}
      </main>

      {/* FAB with optional menu */}
      <div ref={fabMenuRef} className="fixed right-4 bottom-20 lg:bottom-6 z-20">
        {/* Menu popover */}
        {fabMenuOpen && (
          <div className="absolute bottom-16 right-0 mb-2 bg-surface-container rounded-[var(--radius-md)] shadow-[var(--shadow-elevation-3)] overflow-hidden min-w-[220px] animate-in fade-in slide-in-from-bottom-2 duration-150">
            <button
              onClick={() => {
                setFabMenuOpen(false);
                navigate('/events/new');
              }}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-on-surface hover:bg-on-surface/8 transition-colors cursor-pointer"
            >
              <PlusIcon size={18} />
              <span>Create Event</span>
            </button>
            <button
              onClick={() => {
                setFabMenuOpen(false);
                setImportDialogOpen(true);
              }}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-on-surface hover:bg-on-surface/8 transition-colors cursor-pointer"
            >
              <EventIcon size={18} />
              <span>Import Conferences</span>
            </button>
            {hasLlm && (
              <button
                onClick={() => {
                  setFabMenuOpen(false);
                  setBulkDialogOpen(true);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm text-on-surface hover:bg-on-surface/8 transition-colors cursor-pointer"
              >
                <SparklesIcon size={18} />
                <span>Add Multiple Events with AI</span>
              </button>
            )}
          </div>
        )}

        <FAB
          icon={<PlusIcon />}
          label="New event"
          variant="primary"
          onClick={() => {
            setFabMenuOpen((prev) => !prev);
          }}
        />
      </div>

      {/* Bulk Event Dialog */}
      {hasLlm && (
        <BulkEventDialog
          open={bulkDialogOpen}
          onClose={() => setBulkDialogOpen(false)}
        />
      )}

      {importDialogOpen && (
        <ImportConferencesDialog
          open={importDialogOpen}
          onClose={() => setImportDialogOpen(false)}
          onTokenError={handleTokenError}
          onImported={handleImportSuccess}
        />
      )}

      <WhereMyMvpsTokenDialog
        open={tokenDialogOpen}
        message={tokenDialogMessage}
        readOnly={tokenDialogReadOnly}
        onClose={() => {
          setTokenDialogOpen(false);
          setTokenDialogReadOnly(false);
        }}
      />
    </Layout>
  );
}
