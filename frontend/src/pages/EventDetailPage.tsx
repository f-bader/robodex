import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { eventApi, settingsApi, contactApi } from '@/lib/api';
import Layout from '@/components/Layout';
import AppBar from '@/components/AppBar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import TextField from '@/components/ui/TextField';
import FAB from '@/components/ui/FAB';
import Chip from '@/components/ui/Chip';
import Avatar from '@/components/ui/Avatar';
import { Dialog, DialogTitle, DialogContent, DialogActions } from '@/components/ui/Dialog';
import { showSnackbar } from '@/components/ui/Snackbar';
import EmptyState from '@/components/ui/EmptyState';
import ContactAutocomplete from '@/components/ContactAutocomplete';
import EventNameAutocomplete from '@/components/EventNameAutocomplete';
import SuggestContactsPanel from '@/components/SuggestContactsPanel';
import WhereMyMvpsTokenDialog from '@/components/WhereMyMvpsTokenDialog';
import { EditIcon, DeleteIcon, PlusIcon, PeopleIcon, CloseIcon, SaveIcon, EventIcon, MapPinIcon, SparklesIcon, CopyIcon } from '@/components/ui/icons';
import type { CreateEventRequest, UpdateEventRequest, WhereMyMvpsConference } from '@robodex/shared';
import { EVENT_ROLE_PRESETS } from '@robodex/shared';

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isNew = id === 'new';
  const startEditing = Boolean((location.state as { startEditing?: boolean } | null)?.startEditing);
  const emptyFormData: Partial<CreateEventRequest> = {
    name: '',
    event_date: '',
    end_date: '',
    description: '',
    location: '',
    city: '',
    country: '',
  };

  const [isEditing, setIsEditing] = useState(isNew || startEditing);
  const [formData, setFormData] = useState<Partial<CreateEventRequest>>(emptyFormData);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [unlinkDialog, setUnlinkDialog] = useState<{ contactEventId: number; name: string } | null>(null);

  // Role assignment state for adding new contacts (multi-select)
  const [pendingContacts, setPendingContacts] = useState<{ id: number; name: string }[]>([]);
  const [newContactRole, setNewContactRole] = useState('attendee');
  const [customRole, setCustomRole] = useState('');

  // Inline role editing state
  const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
  const [editingRoleValue, setEditingRoleValue] = useState('');
  const [editingRoleCustom, setEditingRoleCustom] = useState('');
  const [tokenDialogOpen, setTokenDialogOpen] = useState(false);
  const [tokenDialogMessage, setTokenDialogMessage] = useState('');

  const applyConferenceSelection = (conference: WhereMyMvpsConference) => {
    setFormData((prev) => ({
      ...prev,
      name: conference.name || prev.name,
      event_date: conference.startDate || prev.event_date,
      end_date: conference.endDate || prev.end_date,
      description: conference.description || prev.description,
      city: conference.location || prev.city,
      country: conference.country || prev.country,
    }));
  };

  // Fetch event data
  const { data: event, isLoading } = useQuery({
    queryKey: ['event', id],
    queryFn: () => eventApi.getById(id!),
    enabled: !isNew,
  });

  useEffect(() => {
    if (isNew) {
      setFormData(emptyFormData);
    }
  }, [id, isNew]);

  useEffect(() => {
    if (isNew || startEditing) {
      setIsEditing(true);
    }
  }, [id, isNew, startEditing]);

  useEffect(() => {
    if (!event) return;
    setFormData({
      name: event.name,
      event_date: event.event_date || '',
      end_date: event.end_date || '',
      description: event.description || '',
      location: event.location || '',
      city: event.city || '',
      country: event.country || '',
    });
  }, [event]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: CreateEventRequest) => eventApi.create(data),
    onSuccess: (newEvent) => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      navigate(`/events/${newEvent.id}`);
      setIsEditing(false);
      showSnackbar({ message: 'Event created', type: 'success' });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { error?: string } } };
      showSnackbar({
        message: axiosError.response?.data?.error || 'Could not create the event. Please try again.',
        type: 'error',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: UpdateEventRequest) => eventApi.update(id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event', id] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      setIsEditing(false);
      showSnackbar({ message: 'Event updated', type: 'success' });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { error?: string } } };
      showSnackbar({
        message: axiosError.response?.data?.error || 'Could not update the event. Please try again.',
        type: 'error',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => eventApi.delete(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      navigate('/events');
      showSnackbar({ message: 'Event deleted', type: 'success' });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to delete event', type: 'error' });
    },
  });

  const copyMutation = useMutation({
    mutationFn: () => eventApi.copy(id!),
    onSuccess: (copiedEvent) => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['event', copiedEvent.id.toString()] });
      navigate(`/events/${copiedEvent.id}`, { state: { startEditing: true } });
      showSnackbar({ message: 'Event copied. Set the new dates before saving.', type: 'success' });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { error?: string } } };
      showSnackbar({
        message: axiosError.response?.data?.error || 'Failed to copy event',
        type: 'error',
      });
    },
  });

  const linkContactMutation = useMutation({
    mutationFn: ({ eventId, request }: { eventId: string; request: { contact_id: number; role: string } }) =>
      eventApi.linkContact(eventId, request),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event', id] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to link contact', type: 'error' });
    },
  });

  const unlinkContactMutation = useMutation({
    mutationFn: ({ eventId, contactEventId }: { eventId: string; contactEventId: string }) =>
      eventApi.unlinkContact(eventId, contactEventId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event', id] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      showSnackbar({ message: 'Contact removed', type: 'success' });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to remove contact', type: 'error' });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ eventId, contactEventId, role }: { eventId: string; contactEventId: string; role: string }) =>
      eventApi.updateContactRole(eventId, contactEventId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event', id] });
      setEditingRoleId(null);
      setEditingRoleValue('');
      setEditingRoleCustom('');
      showSnackbar({ message: 'Role updated', type: 'success' });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to update role', type: 'error' });
    },
  });

  // LLM settings check
  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get(),
  });
  const { data: whereMyMvpsStatus } = useQuery({
    queryKey: ['wheremymvps-status'],
    queryFn: () => settingsApi.getWhereMyMvpsStatus(),
    enabled: isNew,
  });
  const hasLlm = !!settings?.llm_provider;
  const whereMyMvpsSearchEnabled = isNew && whereMyMvpsStatus?.valid === true;
  const whereMyMvpsHelperText = !isNew
    ? undefined
    : whereMyMvpsSearchEnabled
      ? undefined
      : whereMyMvpsStatus?.message || 'Conference search will be available once a valid WhereMyMVPs token is configured.';

  // AI autofill mutation
  const enrichMutation = useMutation({
    mutationFn: (name: string) =>
      eventApi.enrich({ events: [{ name }] }),
    onSuccess: (data) => {
      const enriched = data.events[0];
      if (enriched) {
        setFormData((prev) => ({
          ...prev,
          name: enriched.name || prev.name,
          event_date: enriched.event_date || prev.event_date,
          end_date: enriched.end_date || prev.end_date,
          description: enriched.description || prev.description,
          location: enriched.location || prev.location,
          city: enriched.city || prev.city,
          country: enriched.country || prev.country,
        }));
        showSnackbar({ message: 'Event details filled by AI', type: 'success' });
      }
    },
    onError: (err: unknown) => {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      const serverMessage = axiosErr?.response?.data?.error;
      showSnackbar({ message: serverMessage || 'Failed to enrich event', type: 'error' });
    },
  });

  const handleCreateAndLink = async (name: string, role: string) => {
    if (!id) return;
    const nameParts = name.trim().split(/\s+/);
    const firstname = nameParts[0];
    const lastname = nameParts.length > 1 ? nameParts.slice(1).join(' ') : undefined;
    try {
      const { contact } = await contactApi.create({ firstname, lastname });
      await linkContactMutation.mutateAsync({
        eventId: id,
        request: { contact_id: contact.id, role },
      });
      showSnackbar({
        message: `Created ${contact.firstname}${contact.lastname ? ' ' + contact.lastname : ''} and linked as ${role}`,
        type: 'success',
      });
    } catch {
      showSnackbar({ message: 'Failed to create contact', type: 'error' });
    }
  };

  const handleSave = () => {
    if (!formData.name) {
      showSnackbar({ message: 'Event name is required', type: 'error' });
      return;
    }

    const data: CreateEventRequest = {
      name: formData.name!,
      event_date: formData.event_date || undefined,
      end_date: formData.end_date || undefined,
      description: formData.description || undefined,
      location: formData.location || undefined,
      city: formData.city || undefined,
      country: formData.country || undefined,
    };

    if (isNew) {
      createMutation.mutate(data);
    } else {
      updateMutation.mutate(data);
    }
  };

  const handleLinkContact = async () => {
    if (pendingContacts.length === 0 || !id) return;
    const role = newContactRole === 'custom' ? customRole : newContactRole;
    if (!role.trim()) {
      showSnackbar({ message: 'Please enter a role', type: 'error' });
      return;
    }
    try {
      for (const contact of pendingContacts) {
        await linkContactMutation.mutateAsync({
          eventId: id,
          request: { contact_id: contact.id, role: role.trim() },
        });
      }
      const count = pendingContacts.length;
      setPendingContacts([]);
      setNewContactRole('attendee');
      setCustomRole('');
      showSnackbar({
        message: count === 1 ? 'Contact linked' : `${count} contacts linked`,
        type: 'success',
      });
    } catch {
      // onError in mutation already shows snackbar
    }
  };

  const handleContactSelected = (contactId: number, contactName: string) => {
    setPendingContacts((prev) => [...prev, { id: contactId, name: contactName }]);
  };

  const handleRemovePendingContact = (contactId: number) => {
    setPendingContacts((prev) => prev.filter((c) => c.id !== contactId));
  };

  const handleStartEditRole = (contactEventId: number, currentRole: string) => {
    setEditingRoleId(contactEventId);
    const isPreset = (EVENT_ROLE_PRESETS as readonly string[]).includes(currentRole);
    if (isPreset) {
      setEditingRoleValue(currentRole);
      setEditingRoleCustom('');
    } else {
      setEditingRoleValue('custom');
      setEditingRoleCustom(currentRole);
    }
  };

  const handleSaveRole = (contactEventId: number) => {
    if (!id) return;
    const role = editingRoleValue === 'custom' ? editingRoleCustom : editingRoleValue;
    if (!role.trim()) return;
    updateRoleMutation.mutate({
      eventId: id,
      contactEventId: contactEventId.toString(),
      role: role.trim(),
    });
  };

  const formatDate = (startDate?: string, endDate?: string) => {
    if (!startDate) return 'No date set';
    const opts: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    };
    const start = new Date(startDate).toLocaleDateString('en-US', opts);
    if (!endDate || endDate === startDate) return start;
    const end = new Date(endDate).toLocaleDateString('en-US', opts);
    return `${start} - ${end}`;
  };

  const getLocationLine = (e: { location?: string; city?: string; country?: string }) => {
    const parts = [e.location, e.city, e.country].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : null;
  };

  if (isLoading) {
    return (
      <Layout>
        <AppBar title="Event" showBack />
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  const linkedContactIds = event?.contacts?.map((c) => c.id) || [];
  const excludedContactIds = [...linkedContactIds, ...pendingContacts.map((c) => c.id)];

  return (
    <Layout>
      <AppBar
        title={isNew ? 'New Event' : event?.name || 'Event'}
        showBack
        onBack={() => navigate(isNew ? '/events' : -1 as unknown as string)}
        actions={
          <div className="flex items-center gap-1">
            {isEditing ? (
              <>
                {!isNew && (
                  <Button
                    variant="text"
                    size="sm"
                    onClick={() => {
                      setIsEditing(false);
                      if (event) {
                        setFormData({
                          name: event.name,
                          event_date: event.event_date || '',
                          end_date: event.end_date || '',
                          description: event.description || '',
                          location: event.location || '',
                          city: event.city || '',
                          country: event.country || '',
                        });
                      }
                    }}
                  >
                    Cancel
                  </Button>
                )}
                <Button variant="filled" size="sm" onClick={handleSave}>
                  <SaveIcon size={16} />
                  {isNew ? 'Create' : 'Save'}
                </Button>
              </>
            ) : (
              !isNew && (
                <>
                  <Button
                    variant="text"
                    size="sm"
                    onClick={() => copyMutation.mutate()}
                    disabled={copyMutation.isPending}
                  >
                    <CopyIcon size={16} />
                    {copyMutation.isPending ? 'Copying...' : 'Copy'}
                  </Button>
                  <Button
                    variant="text"
                    size="sm"
                    className="text-error"
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    <DeleteIcon size={16} />
                    Delete
                  </Button>
                </>
              )
            )}
          </div>
        }
      />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Event Hero (view mode) */}
        {!isEditing && event && (
          <Card variant="filled">
            <CardContent className="p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-[var(--radius-md)] bg-tertiary-container text-on-tertiary-container flex items-center justify-center flex-shrink-0">
                  <EventIcon size={24} />
                </div>
                <div className="flex-1 min-w-0">
                  <h1 className="text-xl font-medium text-on-surface">{event.name}</h1>
                  <p className="text-sm text-on-surface-variant mt-1">
                    {formatDate(event.event_date, event.end_date)}
                  </p>
                  {getLocationLine(event) && (
                    <div className="flex items-center gap-1.5 mt-2 text-sm text-on-surface-variant">
                      <MapPinIcon size={16} />
                      <span>{getLocationLine(event)}</span>
                    </div>
                  )}
                  {event.description && (
                    <p className="text-sm text-on-surface-variant mt-3 whitespace-pre-wrap">
                      {event.description}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Event Form (edit mode) */}
        {isEditing && (
          <Card variant="outlined">
            <CardHeader>
              <CardTitle>Event Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                {isNew ? (
                  whereMyMvpsSearchEnabled ? (
                    <EventNameAutocomplete
                      value={formData.name || ''}
                      onChange={(value) => setFormData({ ...formData, name: value })}
                      onSelect={applyConferenceSelection}
                      onTokenError={(message) => {
                        setTokenDialogMessage(message || 'Enter a valid WhereMyMVPs token to search conferences.');
                        setTokenDialogOpen(true);
                      }}
                    />
                  ) : (
                    <TextField
                      label="Event Name"
                      value={formData.name || ''}
                      onChange={(e) => setFormData({ ...formData, name: (e.target as HTMLInputElement).value })}
                      required
                      placeholder="e.g., Tech Conference 2024"
                      helperText={whereMyMvpsHelperText}
                    />
                  )
                ) : (
                  <TextField
                    label="Event Name"
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: (e.target as HTMLInputElement).value })}
                    required
                    placeholder="e.g., Tech Conference 2024"
                  />
                )}
                {hasLlm && isNew && (
                  <Button
                    variant="tonal"
                    size="sm"
                    className="mt-2"
                    onClick={() => {
                      const name = formData.name?.trim();
                      if (!name) {
                        showSnackbar({ message: 'Enter an event name first', type: 'error' });
                        return;
                      }
                      enrichMutation.mutate(name);
                    }}
                    disabled={enrichMutation.isPending || !formData.name?.trim()}
                  >
                    <SparklesIcon size={16} />
                    {enrichMutation.isPending ? 'Filling...' : 'Autofill with AI'}
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField
                  label="Start Date"
                  type="date"
                  value={formData.event_date || ''}
                  onChange={(e) => setFormData({ ...formData, event_date: (e.target as HTMLInputElement).value })}
                />
                <TextField
                  label="End Date"
                  type="date"
                  value={formData.end_date || ''}
                  onChange={(e) => setFormData({ ...formData, end_date: (e.target as HTMLInputElement).value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField
                  label="Location"
                  value={formData.location || ''}
                  onChange={(e) => setFormData({ ...formData, location: (e.target as HTMLInputElement).value })}
                  placeholder="Venue name"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField
                  label="City"
                  value={formData.city || ''}
                  onChange={(e) => setFormData({ ...formData, city: (e.target as HTMLInputElement).value })}
                />
                <TextField
                  label="Country"
                  value={formData.country || ''}
                  onChange={(e) => setFormData({ ...formData, country: (e.target as HTMLInputElement).value })}
                />
              </div>

              <TextField
                label="Description"
                multiline
                value={formData.description || ''}
                onChange={(e) => setFormData({ ...formData, description: (e.target as HTMLTextAreaElement).value })}
                placeholder="Event description..."
              />
            </CardContent>
          </Card>
        )}

        {/* Linked Contacts (only for existing events) */}
        {!isNew && !isEditing && (
          <Card variant="outlined">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PeopleIcon size={20} />
                Linked Contacts
                {event?.contacts && event.contacts.length > 0 && (
                  <span className="text-sm font-normal text-on-surface-variant">
                    ({event.contacts.length})
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {/* Existing linked contacts */}
              {event?.contacts && event.contacts.length > 0 ? (
                <div className="space-y-2 mb-6">
                  {event.contacts.map((contact) => (
                    <div
                      key={contact.contact_event_id}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-[var(--radius-md)] bg-surface-container hover:bg-surface-container-high transition-colors"
                    >
                      <Avatar
                        firstname={contact.firstname}
                        lastname={contact.lastname}
                        photoPath={contact.photo_path}
                        size="sm"
                      />

                      <button
                        onClick={() => navigate(`/contacts/${contact.id}`)}
                        className="font-medium text-sm text-on-surface hover:text-primary transition-colors text-left cursor-pointer"
                      >
                        {contact.firstname} {contact.lastname}
                      </button>

                      <div className="ml-auto flex items-center gap-2">
                        {editingRoleId === contact.contact_event_id ? (
                          <div className="flex items-center gap-2 flex-wrap">
                            <select
                              value={editingRoleValue}
                              onChange={(e) => {
                                setEditingRoleValue(e.target.value);
                                if (e.target.value !== 'custom') {
                                  setEditingRoleCustom('');
                                }
                              }}
                              className="h-8 px-2 rounded-[var(--radius-xs)] border border-outline text-sm bg-surface text-on-surface focus:outline-none focus:border-primary"
                            >
                              {EVENT_ROLE_PRESETS.map((preset) => (
                                <option key={preset} value={preset}>
                                  {preset}
                                </option>
                              ))}
                              <option value="custom">Custom...</option>
                            </select>
                            {editingRoleValue === 'custom' && (
                              <input
                                value={editingRoleCustom}
                                onChange={(e) => setEditingRoleCustom(e.target.value)}
                                placeholder="Custom role"
                                className="h-8 w-28 px-2 rounded-[var(--radius-xs)] border border-outline text-sm bg-surface text-on-surface focus:outline-none focus:border-primary"
                              />
                            )}
                            <Button
                              size="sm"
                              variant="tonal"
                              onClick={() => handleSaveRole(contact.contact_event_id)}
                            >
                              Save
                            </Button>
                            <Button
                              size="sm"
                              variant="text"
                              onClick={() => {
                                setEditingRoleId(null);
                                setEditingRoleValue('');
                                setEditingRoleCustom('');
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Chip
                            label={contact.role}
                            variant="tonal"
                            size="sm"
                            onClick={() => handleStartEditRole(contact.contact_event_id, contact.role)}
                          />
                        )}

                        <button
                          onClick={() => setUnlinkDialog({ contactEventId: contact.contact_event_id, name: `${contact.firstname} ${contact.lastname || ''}`.trim() })}
                          className="flex items-center justify-center w-8 h-8 rounded-full hover:bg-error/8 text-on-surface-variant hover:text-error transition-colors cursor-pointer flex-shrink-0"
                          title="Remove from event"
                        >
                          <CloseIcon size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<PeopleIcon />}
                  title="No contacts linked"
                  description="Add contacts who attended this event"
                  className="py-8"
                />
              )}

              {/* AI Contact Suggestions */}
              {hasLlm && event && (
                <SuggestContactsPanel
                  eventId={id!}
                  linkedContactIds={linkedContactIds}
                  onLinkContact={(contactId, role) => {
                    linkContactMutation.mutate({
                      eventId: id!,
                      request: { contact_id: contactId, role },
                    });
                  }}
                  onCreateAndLink={handleCreateAndLink}
                />
              )}

              {/* Add Contact Section */}
              <div className="p-4 rounded-[var(--radius-md)] bg-surface-container">
                <label className="block text-sm font-medium text-on-surface-variant mb-2">
                  Add Contacts
                </label>
                <ContactAutocomplete
                  excludeContactIds={excludedContactIds}
                  onSelect={handleContactSelected}
                />

                {/* Pending contacts list with role assignment */}
                {pendingContacts.length > 0 && (
                  <div className="mt-3 space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {pendingContacts.map((contact) => (
                        <Chip
                          key={contact.id}
                          label={contact.name}
                          variant="tonal"
                          size="sm"
                          onRemove={() => handleRemovePendingContact(contact.id)}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <label className="text-sm font-medium text-on-surface-variant">Role:</label>
                      <select
                        value={newContactRole}
                        onChange={(e) => {
                          setNewContactRole(e.target.value);
                          if (e.target.value !== 'custom') {
                            setCustomRole('');
                          }
                        }}
                        className="h-8 px-2 rounded-[var(--radius-xs)] border border-outline text-sm bg-surface text-on-surface focus:outline-none focus:border-primary"
                      >
                        {EVENT_ROLE_PRESETS.map((preset) => (
                          <option key={preset} value={preset}>
                            {preset}
                          </option>
                        ))}
                        <option value="custom">Custom...</option>
                      </select>
                      {newContactRole === 'custom' && (
                        <input
                          value={customRole}
                          onChange={(e) => setCustomRole(e.target.value)}
                          placeholder="Custom role"
                          className="h-8 w-36 px-2 rounded-[var(--radius-xs)] border border-outline text-sm bg-surface text-on-surface focus:outline-none focus:border-primary"
                        />
                      )}
                      <Button size="sm" variant="tonal" onClick={handleLinkContact}>
                        <PlusIcon size={16} />
                        {pendingContacts.length === 1 ? 'Add' : `Add ${pendingContacts.length}`}
                      </Button>
                      <Button
                        size="sm"
                        variant="text"
                        onClick={() => {
                          setPendingContacts([]);
                          setNewContactRole('attendee');
                          setCustomRole('');
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Edit FAB (view mode only) */}
      {!isNew && !isEditing && (
        <FAB
          icon={<EditIcon />}
          variant="primary"
          className="fixed right-4 bottom-20 lg:bottom-6 z-20"
          onClick={() => setIsEditing(true)}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete Event</DialogTitle>
        <DialogContent>
          Are you sure you want to delete "{event?.name}"? This action cannot be undone.
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button variant="destructive" onClick={() => { deleteMutation.mutate(); setDeleteDialogOpen(false); }}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* Unlink Contact Confirmation Dialog */}
      <Dialog open={!!unlinkDialog} onClose={() => setUnlinkDialog(null)}>
        <DialogTitle>Remove Contact</DialogTitle>
        <DialogContent>
          Remove {unlinkDialog?.name} from this event?
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setUnlinkDialog(null)}>Cancel</Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (unlinkDialog) {
                unlinkContactMutation.mutate({
                  eventId: id!,
                  contactEventId: unlinkDialog.contactEventId.toString(),
                });
                setUnlinkDialog(null);
              }
            }}
          >
            Remove
          </Button>
        </DialogActions>
      </Dialog>

      <WhereMyMvpsTokenDialog
        open={tokenDialogOpen}
        message={tokenDialogMessage}
        onClose={() => setTokenDialogOpen(false)}
      />
    </Layout>
  );
}
