import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { eventApi } from '@/lib/api';
import { getPhotoUrl } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import ContactAutocomplete from '@/components/ContactAutocomplete';
import type { CreateEventRequest, UpdateEventRequest } from '@robodex/shared';
import { EVENT_ROLE_PRESETS } from '@robodex/shared';

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isNew = id === 'new';

  const [isEditing, setIsEditing] = useState(isNew);
  const [formData, setFormData] = useState<Partial<CreateEventRequest>>({
    name: '',
    event_date: '',
    description: '',
    location: '',
    city: '',
    country: '',
  });
  const [formLoaded, setFormLoaded] = useState(false);

  // Role assignment state for adding new contact
  const [pendingContactId, setPendingContactId] = useState<number | null>(null);
  const [newContactRole, setNewContactRole] = useState('attendee');
  const [customRole, setCustomRole] = useState('');

  // Inline role editing state
  const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
  const [editingRoleValue, setEditingRoleValue] = useState('');
  const [editingRoleCustom, setEditingRoleCustom] = useState('');

  // Fetch event data
  const { data: event, isLoading } = useQuery({
    queryKey: ['event', id],
    queryFn: () => eventApi.getById(id!),
    enabled: !isNew,
  });

  // Initialize form data from event (sync pattern avoids useEffect setState)
  if (event && !formLoaded) {
    setFormLoaded(true);
    setFormData({
      name: event.name,
      event_date: event.event_date || '',
      description: event.description || '',
      location: event.location || '',
      city: event.city || '',
      country: event.country || '',
    });
  }

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: CreateEventRequest) => eventApi.create(data),
    onSuccess: (newEvent) => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      navigate(`/events/${newEvent.id}`);
      setIsEditing(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: UpdateEventRequest) => eventApi.update(id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event', id] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      setIsEditing(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => eventApi.delete(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      navigate('/events');
    },
  });

  const linkContactMutation = useMutation({
    mutationFn: ({ eventId, request }: { eventId: string; request: { contact_id: number; role: string } }) =>
      eventApi.linkContact(eventId, request),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event', id] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      setPendingContactId(null);
      setNewContactRole('attendee');
      setCustomRole('');
    },
  });

  const unlinkContactMutation = useMutation({
    mutationFn: ({ eventId, contactEventId }: { eventId: string; contactEventId: string }) =>
      eventApi.unlinkContact(eventId, contactEventId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event', id] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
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
    },
  });

  const handleSave = () => {
    if (!formData.name) {
      alert('Event name is required');
      return;
    }

    const data: CreateEventRequest = {
      name: formData.name!,
      event_date: formData.event_date || undefined,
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

  const handleDelete = () => {
    if (confirm('Are you sure you want to delete this event?')) {
      deleteMutation.mutate();
    }
  };

  const handleLinkContact = () => {
    if (!pendingContactId || !id) return;
    const role = newContactRole === 'custom' ? customRole : newContactRole;
    if (!role.trim()) {
      alert('Please enter a role');
      return;
    }
    linkContactMutation.mutate({
      eventId: id,
      request: { contact_id: pendingContactId, role: role.trim() },
    });
  };

  const handleContactSelected = (contactId: number) => {
    setPendingContactId(contactId);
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

  const formatDate = (date?: string) => {
    if (!date) return 'No date';
    return new Date(date).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getInitials = (firstname: string, lastname?: string) => {
    if (lastname) {
      return `${firstname[0]}${lastname[0]}`.toUpperCase();
    }
    return firstname.slice(0, 2).toUpperCase();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        Loading event...
      </div>
    );
  }

  const linkedContactIds = event?.contacts?.map((c) => c.id) || [];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/')}
                className="text-xl font-bold text-gray-900 hover:text-primary"
              >
                Robodex
              </button>
              <span className="text-gray-400">&rarr;</span>
              <button
                onClick={() => navigate('/events')}
                className="text-xl text-gray-600 hover:text-primary"
              >
                Events
              </button>
              <span className="text-gray-400">&rarr;</span>
              <h1 className="text-xl font-bold text-gray-900">
                {isNew ? 'New Event' : event?.name}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              {!isNew && !isEditing && (
                <>
                  <Button variant="outline" onClick={() => setIsEditing(true)}>
                    Edit
                  </Button>
                  <Button variant="destructive" onClick={handleDelete}>
                    Delete
                  </Button>
                </>
              )}
              {isEditing && (
                <>
                  {!isNew && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setIsEditing(false);
                        if (event) {
                          setFormData({
                            name: event.name,
                            event_date: event.event_date || '',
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
                  <Button onClick={handleSave}>
                    {isNew ? 'Create' : 'Save'}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Event Details */}
        <Card>
          <CardHeader>
            <CardTitle>Event Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Event Name <span className="text-red-500">*</span>
              </label>
              {isEditing ? (
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              ) : (
                <p className="text-gray-900">{event?.name}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Event Date</label>
                {isEditing ? (
                  <Input
                    type="date"
                    value={formData.event_date}
                    onChange={(e) => setFormData({ ...formData, event_date: e.target.value })}
                  />
                ) : (
                  <p className="text-gray-900">{formatDate(event?.event_date)}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Location</label>
                {isEditing ? (
                  <Input
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    placeholder="Venue name"
                  />
                ) : (
                  <p className="text-gray-900">{event?.location || '\u2014'}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">City</label>
                {isEditing ? (
                  <Input
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  />
                ) : (
                  <p className="text-gray-900">{event?.city || '\u2014'}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Country</label>
                {isEditing ? (
                  <Input
                    value={formData.country}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  />
                ) : (
                  <p className="text-gray-900">{event?.country || '\u2014'}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              {isEditing ? (
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md min-h-[80px]"
                  placeholder="Event description..."
                />
              ) : (
                <p className="text-gray-900 whitespace-pre-wrap">
                  {event?.description || '\u2014'}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Linked Contacts (only for existing events) */}
        {!isNew && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Linked Contacts</CardTitle>
            </CardHeader>
            <CardContent>
              {/* Existing linked contacts */}
              {event?.contacts && event.contacts.length > 0 ? (
                <div className="space-y-3 mb-6">
                  {event.contacts.map((contact) => (
                    <div
                      key={contact.contact_event_id}
                      className="flex items-center gap-3 p-3 border rounded-lg"
                    >
                      {/* Avatar */}
                      {contact.photo_path && getPhotoUrl(contact.photo_path) ? (
                        <img
                          src={getPhotoUrl(contact.photo_path)!}
                          alt={contact.firstname}
                          className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-medium flex-shrink-0">
                          {getInitials(contact.firstname, contact.lastname)}
                        </div>
                      )}

                      {/* Name */}
                      <button
                        onClick={() => navigate(`/contacts/${contact.id}`)}
                        className="font-medium hover:text-primary text-left"
                      >
                        {contact.firstname} {contact.lastname}
                      </button>

                      {/* Role */}
                      <div className="ml-auto flex items-center gap-2">
                        {editingRoleId === contact.contact_event_id ? (
                          <div className="flex items-center gap-2">
                            <select
                              value={editingRoleValue}
                              onChange={(e) => {
                                setEditingRoleValue(e.target.value);
                                if (e.target.value !== 'custom') {
                                  setEditingRoleCustom('');
                                }
                              }}
                              className="px-2 py-1 border border-gray-300 rounded text-sm"
                            >
                              {EVENT_ROLE_PRESETS.map((preset) => (
                                <option key={preset} value={preset}>
                                  {preset}
                                </option>
                              ))}
                              <option value="custom">Custom...</option>
                            </select>
                            {editingRoleValue === 'custom' && (
                              <Input
                                value={editingRoleCustom}
                                onChange={(e) => setEditingRoleCustom(e.target.value)}
                                placeholder="Custom role"
                                className="h-8 w-32"
                              />
                            )}
                            <Button
                              size="sm"
                              onClick={() => handleSaveRole(contact.contact_event_id)}
                            >
                              Save
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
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
                          <button
                            onClick={() => handleStartEditRole(contact.contact_event_id, contact.role)}
                            className="inline-block px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded-full hover:bg-blue-200 transition-colors"
                            title="Click to edit role"
                          >
                            {contact.role}
                          </button>
                        )}

                        {/* Unlink button */}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (confirm(`Remove ${contact.firstname} from this event?`)) {
                              unlinkContactMutation.mutate({
                                eventId: id!,
                                contactEventId: contact.contact_event_id.toString(),
                              });
                            }
                          }}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground mb-6">
                  No contacts linked to this event yet.
                </p>
              )}

              {/* Add Contact Section */}
              <div className="p-4 bg-gray-50 rounded-lg">
                <label className="block text-sm font-medium mb-2">Add Contact</label>
                <ContactAutocomplete
                  excludeContactIds={linkedContactIds}
                  onSelect={handleContactSelected}
                />

                {/* Pending contact role assignment */}
                {pendingContactId !== null && (
                  <div className="mt-3 flex items-center gap-3">
                    <label className="text-sm font-medium">Role:</label>
                    <select
                      value={newContactRole}
                      onChange={(e) => {
                        setNewContactRole(e.target.value);
                        if (e.target.value !== 'custom') {
                          setCustomRole('');
                        }
                      }}
                      className="px-2 py-1 border border-gray-300 rounded text-sm"
                    >
                      {EVENT_ROLE_PRESETS.map((preset) => (
                        <option key={preset} value={preset}>
                          {preset}
                        </option>
                      ))}
                      <option value="custom">Custom...</option>
                    </select>
                    {newContactRole === 'custom' && (
                      <Input
                        value={customRole}
                        onChange={(e) => setCustomRole(e.target.value)}
                        placeholder="Custom role"
                        className="h-8 w-40"
                      />
                    )}
                    <Button size="sm" onClick={handleLinkContact}>
                      Add
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setPendingContactId(null);
                        setNewContactRole('attendee');
                        setCustomRole('');
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
